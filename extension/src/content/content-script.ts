/**
 * Content Script - Runs on Irvine Company Office website pages
 * Extracts property data, suites, and images from the DOM
 */

import {
  CapturedProperty,
  CapturedImage,
  Suite,
  Building,
  MessageType,
  Message,
} from '../shared/types';
import {
  SELECTORS,
  PATTERNS,
  URL_PATTERNS,
  getTextContent,
  getAllElements,
  extractNumber,
  extractPrice,
} from './selectors';
import { logPageStructure } from './debug-helper';

console.log('[Irvine Office Capture] Content script loaded');

/**
 * Detect page type based on URL
 */
function getPageType(): 'listing' | 'detail' | 'availabilities' | 'unknown' {
  const url = window.location.href;

  if (URL_PATTERNS.AVAILABILITIES.test(url)) return 'availabilities';
  if (URL_PATTERNS.PROPERTY_DETAIL.test(url)) return 'detail';
  if (URL_PATTERNS.PROPERTY_LISTING.test(url)) return 'listing';

  // If on irvinecompanyoffice.com, treat as detail page (fallback)
  if (url.includes('irvinecompanyoffice.com')) return 'detail';

  return 'unknown';
}

/**
 * Extract building information from page
 */
function extractBuildingInfo(): Building | null {
  console.log('[Extract] Looking for building info...');

  // Try multiple selectors for building name
  let name = '';
  let address = '';

  // Look for h2 elements first (most likely to have building name)
  const h2Elements = Array.from(document.querySelectorAll('h2'));
  for (const h2 of h2Elements) {
    const text = h2.textContent?.trim();
    if (text && text.length > 3 && !text.includes('HIDE')) {
      name = text;
      console.log('[Extract] Found building name in h2:', name);
      break;
    }
  }

  // Fallback to h1 if no h2 found
  if (!name) {
    const nameElement = document.querySelector('h1');
    name = nameElement?.textContent?.trim() || '';
  }

  if (!name) {
    console.log('[Extract] No building name found');
    return null;
  }

  // Look for address (usually near the building name or in a specific structure)
  const addressElements = Array.from(document.querySelectorAll('h3, .address, [class*="address"]'));
  for (const el of addressElements) {
    const text = el.textContent?.trim();
    if (text && (text.includes('Road') || text.includes('Street') || text.includes('Avenue') || /\d+/.test(text))) {
      address = text;
      console.log('[Extract] Found address:', address);
      break;
    }
  }

  const building: Building = {
    name,
    address: address || name, // Use name as fallback
    city: 'San Diego', // Default based on Del Mar Heights
    state: 'CA',
  };

  console.log('[Extract] Building info:', building);
  return building;
}

/**
 * Score a table to determine if it's a suite availability table
 * Returns higher score for tables that look like suite tables
 */
function scoreTable(table: HTMLTableElement): number {
  let score = 0;
  const rows = Array.from(table.querySelectorAll('tr'));

  if (rows.length === 0) return 0;

  // Check first few rows for patterns
  const sampleSize = Math.min(5, rows.length);
  for (let i = 0; i < sampleSize; i++) {
    const row = rows[i];
    const cells = Array.from(row.querySelectorAll('td, th'));
    const cellTexts = cells.map(c => c.textContent?.trim() || '');
    const allText = cellTexts.join(' ');

    // NEGATIVE scoring - patterns that indicate NOT a suite table

    // Contains arrow characters (keyboard shortcuts)
    if (/[←→↑↓⬅➡⬆⬇]/.test(allText)) {
      score -= 100;
    }

    // Has only 2 cells (keyboard shortcut rows)
    if (cells.length === 2) {
      score -= 10;
    }

    // Contains "Move left", "Zoom in", etc.
    if (/move (left|right|up|down)|zoom|jump (up|down)/i.test(allText)) {
      score -= 50;
    }

    // POSITIVE scoring - patterns that indicate a suite table

    // Has header row with suite-related columns
    if (/suite|plan|sq ft|rate|status|details|contig/i.test(allText)) {
      score += 30;
    }

    // Contains suite numbers (2-4 digit numbers)
    if (/^\d{2,4}$/.test(cellTexts[0])) {
      score += 20;
    }

    // Contains square footage numbers (with commas)
    if (/\d{1,3},\d{3}/.test(allText)) {
      score += 15;
    }

    // Contains dollar amounts
    if (/\$\d+\.\d{2}/.test(allText)) {
      score += 15;
    }

    // Contains "FSG+E" or similar lease types
    if (/FSG\+E|NNN|MG/i.test(allText)) {
      score += 10;
    }

    // Contains "Available" or "Call to Show"
    if (/available|call to show|under construction/i.test(allText)) {
      score += 10;
    }

    // Has 6+ cells (suite tables are wide)
    if (cells.length >= 6) {
      score += 5;
    }
  }

  return score;
}

/**
 * Find the best suite table on the page
 */
function findBestSuiteTable(): HTMLTableElement | null {
  const tables = Array.from(document.querySelectorAll('table'));

  if (tables.length === 0) {
    console.log('[Extract] No tables found on page');
    return null;
  }

  console.log(`[Extract] Found ${tables.length} tables, scoring each...`);

  let bestTable: HTMLTableElement | null = null;
  let bestScore = -Infinity;

  for (let i = 0; i < tables.length; i++) {
    const table = tables[i] as HTMLTableElement;
    const score = scoreTable(table);
    console.log(`[Extract] Table ${i + 1} score: ${score}`);

    if (score > bestScore) {
      bestScore = score;
      bestTable = table;
    }
  }

  if (bestTable && bestScore > 0) {
    console.log(`[Extract] Selected table with score: ${bestScore}`);
    return bestTable;
  }

  console.log('[Extract] No suitable suite table found');
  return null;
}

/**
 * Extract suite data from div-based availability table
 */
function extractFromDivTable(): Suite[] {
  console.log('[Extract] Looking for div-based availabilities table...');
  const suites: Suite[] = [];

  // Find the availabilities table container
  const tableContainer = document.querySelector('.availabilities-table');
  if (!tableContainer) {
    console.log('[Extract] No availabilities-table found');
    return suites;
  }

  console.log('[Extract] Found availabilities-table');

  // Find all suite rows (skip header row)
  const suiteRows = tableContainer.querySelectorAll('.availabilities-table__body__content.availabilities-table__row');
  console.log(`[Extract] Found ${suiteRows.length} suite rows`);

  for (const row of Array.from(suiteRows)) {
    try {
      // Extract suite number
      const suiteEl = row.querySelector('.availabilities-table__column.modifier--suite span');
      const suiteNumber = suiteEl?.textContent?.trim();
      if (!suiteNumber) {
        console.log('[Extract] Skipping row - no suite number');
        continue;
      }

      // Extract square footage
      const sqftEl = row.querySelector('.availabilities-table__column.modifier--sqft span');
      const sqftText = sqftEl?.textContent?.trim() || '';
      const squareFootage = extractNumber(sqftText);
      if (!squareFootage) {
        console.log(`[Extract] Skipping suite ${suiteNumber} - no square footage`);
        continue;
      }

      // Extract rate and lease type
      const rateEl = row.querySelector('.availabilities-table__column.modifier--rate');
      const rateSpans = rateEl?.querySelectorAll('span');
      let rentalRate: number | null = null;
      let leaseType: string | null = null;

      if (rateSpans && rateSpans.length >= 1) {
        const rateText = rateSpans[0]?.textContent?.trim() || '';
        console.log(`[Extract] Suite ${suiteNumber} rate text:`, rateText);
        rentalRate = extractPrice(rateText);

        if (rateSpans.length >= 2) {
          leaseType = rateSpans[1]?.textContent?.trim() || null;
          console.log(`[Extract] Suite ${suiteNumber} lease type:`, leaseType);
        }
      }

      // Extract status
      const statusEl = row.querySelector('.availabilities-table__column.modifier--status');
      const statusText = statusEl?.textContent?.trim() || '';
      const isAvailable = /available/i.test(statusText) && !/under construction/i.test(statusText);

      // Extract features
      const featuresEl = row.querySelector('.availabilities-table__column.modifier--space-features');
      const featuresText = featuresEl?.textContent?.trim();
      const features = featuresText ? { features: featuresText } : undefined;

      // Determine workspace type
      let workspaceType = 'office';
      if (/flex/i.test(featuresText || '')) workspaceType = 'flex';
      if (/coworking/i.test(featuresText || '')) workspaceType = 'coworking';

      // Check for floor number
      let floorNumber: number | undefined;
      if (/ground floor/i.test(featuresText || '')) {
        floorNumber = 1;
      }

      const suite: Suite = {
        suite_number: suiteNumber,
        square_footage: squareFootage,
        is_available: isAvailable,
        rental_rate: rentalRate,
        lease_type: leaseType,
        workspace_type: workspaceType,
        features,
        floor_number: floorNumber,
      };

      suites.push(suite);
      console.log('[Extract] Suite extracted:', suite);
    } catch (error) {
      console.error('[Extract] Error extracting suite from div row:', error);
    }
  }

  return suites;
}

/**
 * Extract suite data from table rows
 */
function extractSuites(): Suite[] {
  console.log('[Extract] Looking for suites...');

  // First try div-based table (modern Irvine Company site)
  let suites = extractFromDivTable();
  if (suites.length > 0) {
    console.log(`[Extract] Found ${suites.length} suites from div-based table`);
    return suites;
  }

  // Fallback to HTML table extraction
  const table = findBestSuiteTable();
  if (!table) {
    console.log('[Extract] No valid suite table found');
    return [];
  }

  suites = [];
  let allRows: Element[] = [];

  console.log('[Extract] Processing selected HTML table');
  allRows = Array.from(table.querySelectorAll('tr'));

  // Filter out header rows (rows with th elements or header classes)
  allRows = allRows.filter(row => {
    // Skip if has th elements
    if (row.querySelector('th')) {
      console.log('[Extract] Skipping header row with th elements');
      return false;
    }

    // Skip if row has header-related classes
    const rowClass = row.className || '';
    if (/header|thead|title/i.test(rowClass)) {
      console.log('[Extract] Skipping row with header class:', rowClass);
      return false;
    }

    return true;
  });

  console.log(`[Extract] Processing ${allRows.length} total rows`);

  for (const row of allRows) {
    try {
      // Get all cells - try both td (table cells) and generic divs (for div-based tables)
      let cells: Element[] = Array.from(row.querySelectorAll('td'));

      if (cells.length === 0) {
        // For div-based tables, get direct children
        cells = Array.from(row.children).filter(child => {
          // Filter out buttons and other non-data elements
          return !['BUTTON', 'A', 'IFRAME'].includes(child.tagName);
        });
      }

      console.log(`[Extract] Row has ${cells.length} cells:`, cells.map(c => c.textContent?.trim().substring(0, 30)));

      // Need at least 3 cells for valid suite data (suite#, sqft, rate)
      if (cells.length < 3) {
        console.log('[Extract] Skipping row - not enough cells');
        continue;
      }

      // Extract suite number from first cell
      const suiteNumText = cells[0]?.textContent?.trim();
      if (!suiteNumText) {
        console.log('[Extract] Skipping row - no suite number in first cell');
        continue;
      }

      // Validate suite number is numeric (filter out non-suite rows like "Page Down")
      if (!/\d+/.test(suiteNumText)) {
        console.log('[Extract] Skipping row - suite number not numeric:', suiteNumText);
        continue;
      }

      console.log('[Extract] Suite number text:', suiteNumText);

      const suiteMatch = suiteNumText.match(PATTERNS.SUITE_NUMBER);
      const suiteNumber = suiteMatch ? suiteMatch[1] : suiteNumText;

      // Skip cells that look like column headers (all uppercase, common header words)
      if (/^(SUITE|PLAN|SQ FT|RATE|STATUS|DETAILS|CONTIG|FEATURES)$/i.test(suiteNumber)) {
        console.log('[Extract] Skipping header cell:', suiteNumber);
        continue;
      }

      // Extract square footage - skip PLAN column, check multiple cells
      let squareFootage: number | null = null;
      let sqftCellIndex = 1;

      // The PLAN column might be cell[1], so check cell[1] and cell[2] for square footage
      for (let i = 1; i <= 2 && i < cells.length; i++) {
        const sizeText = cells[i]?.textContent?.trim() || '';
        squareFootage = extractNumber(sizeText);
        if (squareFootage) {
          sqftCellIndex = i;
          console.log(`[Extract] Found square footage ${squareFootage} in cell ${i}:`, sizeText);
          break;
        }
      }

      if (!squareFootage) {
        console.log(`[Extract] Skipping suite ${suiteNumber} - no size found`);
        continue;
      }

      // Extract rental rate and lease type from the cell after square footage
      let rateCellIndex = sqftCellIndex + 1;
      const rateText = cells[rateCellIndex]?.textContent?.trim() || '';
      console.log('[Extract] Rate text from cell', rateCellIndex, ':', rateText);
      const rentalRate = extractPrice(rateText) || null;

      // Extract lease type from rate text (e.g., "FSG+E" from "$4.20 FSG+E")
      let leaseType: string | null = null;
      if (rateText) {
        const leaseTypeMatch = rateText.match(/([A-Z]+(?:\+[A-Z]+)*)/);
        if (leaseTypeMatch) {
          leaseType = leaseTypeMatch[1];
          console.log('[Extract] Lease type:', leaseType);
        }
      }

      // Extract status/availability - look in last few cells
      let statusText = '';
      let isAvailable = false;

      // Check last 3 cells for availability status
      for (let i = Math.max(rateCellIndex + 1, cells.length - 3); i < cells.length; i++) {
        const cellText = cells[i]?.textContent?.trim() || '';
        if (/available|occupied|call to show|under construction/i.test(cellText)) {
          statusText = cellText;
          isAvailable = /available/i.test(cellText) && !/under construction/i.test(cellText);
          console.log('[Extract] Status text:', statusText, '- Available:', isAvailable);
          break;
        }
      }

      // Extract features from all cells after rate
      const allCellText = cells.slice(rateCellIndex + 1).map(c => c.textContent?.trim()).join(' ');
      const featuresMatch = allCellText.match(PATTERNS.FEATURES);
      const features = featuresMatch ? { features: featuresMatch } : undefined;

      // Determine workspace type
      let workspaceType = 'office';
      if (/flex/i.test(allCellText)) workspaceType = 'flex';
      if (/coworking/i.test(allCellText)) workspaceType = 'coworking';

      const suite: Suite = {
        suite_number: suiteNumber,
        square_footage: squareFootage,
        is_available: isAvailable,
        rental_rate: rentalRate,
        lease_type: leaseType,
        workspace_type: workspaceType,
        features,
      };

      // Extract floor number if mentioned in any cell
      const floorMatch = allCellText.match(PATTERNS.FLOOR_NUMBER);
      if (floorMatch) {
        if (/ground/i.test(floorMatch[0])) {
          suite.floor_number = 1;
          console.log('[Extract] Floor: Ground (1)');
        } else if (floorMatch[1]) {
          suite.floor_number = parseInt(floorMatch[1], 10);
          console.log('[Extract] Floor:', suite.floor_number);
        }
      }

      suites.push(suite);
      console.log('[Extract] Suite extracted:', suite);
    } catch (error) {
      console.error('[Extract] Error extracting suite:', error);
    }
  }

  return suites;
}

/**
 * Extract images from page
 */
function extractImages(): CapturedImage[] {
  console.log('[Extract] Looking for images...');
  const images: CapturedImage[] = [];

  // Extract floor plan links
  const floorPlanLinks = getAllElements(SELECTORS.FLOOR_PLAN_LINK);
  for (const link of floorPlanLinks) {
    const href = (link as HTMLAnchorElement).href;
    if (href) {
      images.push({
        entityType: 'suite',
        entityRef: 'unknown', // Will be linked later
        imageType: 'floor_plan',
        url: href,
        altText: link.textContent?.trim() || 'Floor Plan',
      });
    }
  }

  // Extract photo links
  const photoLinks = getAllElements(SELECTORS.PHOTO_LINK);
  for (const link of photoLinks) {
    const href = (link as HTMLAnchorElement).href;
    if (href) {
      images.push({
        entityType: 'building',
        entityRef: 'building',
        imageType: 'interior',
        url: href,
        altText: link.textContent?.trim() || 'Photo',
      });
    }
  }

  // Extract building images
  const buildingImages = getAllElements(SELECTORS.BUILDING_IMAGE);
  for (const img of buildingImages) {
    const src = (img as HTMLImageElement).src;
    if (src && !src.includes('data:image')) {
      images.push({
        entityType: 'building',
        entityRef: 'building',
        imageType: 'exterior',
        url: src,
        altText: (img as HTMLImageElement).alt || 'Building Photo',
      });
    }
  }

  console.log(`[Extract] Found ${images.length} images`);
  return images;
}

/**
 * Main capture function
 */
async function capturePropertyData(): Promise<CapturedProperty | null> {
  console.log('[Capture] Starting property data capture...');

  try {
    // Log page structure for debugging
    console.log('[Capture] Calling logPageStructure...');
    logPageStructure();
    console.log('[Capture] logPageStructure completed');

    console.log('[Capture] Getting page type...');
    const pageType = getPageType();
    console.log('[Capture] Page type:', pageType);

    if (pageType === 'unknown') {
      console.log('[Capture] Unknown page type, skipping');
      return null;
    }

    // Extract building info
    console.log('[Capture] Extracting building info...');
    const building = extractBuildingInfo();
    console.log('[Capture] Building extraction completed:', building);

    if (!building) {
      console.log('[Capture] No building info found');
      return null;
    }

    // Extract suites
    console.log('[Capture] Extracting suites...');
    const suites = extractSuites();
    console.log('[Capture] Suite extraction completed, found:', suites.length);

    if (suites.length === 0) {
      console.log('[Capture] No suites found');
    }

    // Extract images
    console.log('[Capture] Extracting images...');
    const images = extractImages();
    console.log('[Capture] Image extraction completed, found:', images.length);

    const property: CapturedProperty = {
      building,
      suites,
      images,
      sourceUrl: window.location.href,
      capturedAt: new Date().toISOString(),
    };

    console.log('[Capture] Property captured successfully:', property);
    return property;
  } catch (error) {
    console.error('[Capture] Error in capturePropertyData:', error);
    throw error;
  }
}

/**
 * Send captured data to background script
 */
async function sendToBackground(property: CapturedProperty) {
  console.log('[Capture] Sending to background script...');

  const message: Message = {
    type: MessageType.PROPERTY_CAPTURED,
    payload: property,
  };

  try {
    // Increase timeout to 30 seconds to allow for API calls
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Background script timeout after 30s')), 30000)
    );

    const sendPromise = chrome.runtime.sendMessage(message);

    const response = await Promise.race([sendPromise, timeoutPromise]);
    console.log('[Capture] Background response:', response);

    if (!response || !response.success) {
      throw new Error(response?.error || 'Background script did not respond successfully');
    }
  } catch (error) {
    console.error('[Capture] Error sending to background:', error);

    // Check if it's a context invalidation error
    if (error instanceof Error && error.message.includes('Extension context invalidated')) {
      throw new Error('Extension was reloaded. Please refresh the page and try again.');
    }

    // If it's a timeout error, treat it as success since the message was sent
    // The background script will process it asynchronously
    if (error instanceof Error && error.message.includes('timeout')) {
      console.warn('[Capture] Timeout waiting for response, but message was sent successfully');
      console.warn('[Capture] Property will be synced in the background');
      return; // Don't throw, treat as success
    }

    throw error; // Re-throw so the button handler can catch it
  }
}

/**
 * Add capture button to page
 */
function addCaptureButton() {
  // Check if button already exists
  if (document.getElementById('irvine-capture-btn')) return;

  const button = document.createElement('button');
  button.id = 'irvine-capture-btn';
  button.textContent = '📊 Capture Property Data';
  button.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    z-index: 99999;
    padding: 12px 24px;
    background: #da291c;
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(218, 41, 28, 0.3);
    transition: all 0.2s;
  `;

  button.addEventListener('mouseover', () => {
    button.style.transform = 'translateY(-2px)';
    button.style.boxShadow = '0 6px 16px rgba(218, 41, 28, 0.4)';
  });

  button.addEventListener('mouseout', () => {
    button.style.transform = 'translateY(0)';
    button.style.boxShadow = '0 4px 12px rgba(218, 41, 28, 0.3)';
  });

  button.addEventListener('click', async () => {
    console.log('[Button] Click event triggered');
    button.disabled = true;
    button.textContent = '⏳ Capturing...';

    try {
      console.log('[Button] Starting capturePropertyData...');
      const property = await capturePropertyData();
      console.log('[Button] capturePropertyData completed:', property);

      if (property) {
        console.log('[Button] Sending to background...');
        await sendToBackground(property);
        console.log('[Button] Background send completed');

        button.textContent = '✅ Captured!';
        button.style.background = '#28a745';

        setTimeout(() => {
          button.textContent = '📊 Capture Property Data';
          button.style.background = '#da291c';
          button.disabled = false;
        }, 2000);
      } else {
        console.log('[Button] No property data returned');
        button.textContent = '❌ No data found';
        button.style.background = '#dc3545';

        setTimeout(() => {
          button.textContent = '📊 Capture Property Data';
          button.style.background = '#da291c';
          button.disabled = false;
        }, 2000);
      }
    } catch (error) {
      console.error('[Capture] Error caught:', error);
      button.textContent = '❌ Error';
      button.style.background = '#dc3545';

      setTimeout(() => {
        button.textContent = '📊 Capture Property Data';
        button.style.background = '#da291c';
        button.disabled = false;
      }, 2000);
    }
  });

  document.body.appendChild(button);
  console.log('[Capture] Button added to page');
}

/**
 * Initialize content script
 */
function init() {
  console.log('[Irvine Office Capture] Initializing...');

  // Only run on Irvine Company Office pages
  if (!window.location.hostname.includes('irvinecompanyoffice.com')) {
    console.log('[Irvine Office Capture] Not on Irvine Company Office site, skipping');
    return;
  }

  // Wait for DOM to be ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addCaptureButton);
  } else {
    addCaptureButton();
  }

  // Listen for messages from background script
  chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
    console.log('[Content] Message received:', message);

    if (message.type === MessageType.REQUEST_SYNC) {
      capturePropertyData().then((property) => {
        if (property) {
          sendToBackground(property);
        }
        sendResponse({ success: true });
      });
      return true; // Keep channel open for async response
    }

    return false;
  });
}

// Initialize
init();
