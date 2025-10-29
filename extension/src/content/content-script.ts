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

console.log('[Irvine Office Capture] Content script loaded');

/**
 * Detect page type based on URL
 */
function getPageType(): 'listing' | 'detail' | 'availabilities' | 'unknown' {
  const url = window.location.href;

  if (URL_PATTERNS.AVAILABILITIES.test(url)) return 'availabilities';
  if (URL_PATTERNS.PROPERTY_DETAIL.test(url)) return 'detail';
  if (URL_PATTERNS.PROPERTY_LISTING.test(url)) return 'listing';

  return 'unknown';
}

/**
 * Extract building information from page
 */
function extractBuildingInfo(): Building | null {
  console.log('[Extract] Looking for building info...');

  // Try to find building name
  const nameElement = document.querySelector(SELECTORS.BUILDING_NAME);
  if (!nameElement) {
    console.log('[Extract] No building name found');
    return null;
  }

  const name = nameElement.textContent?.trim();
  if (!name) return null;

  // Extract address
  const addressElement = document.querySelector(SELECTORS.BUILDING_ADDRESS);
  const address = addressElement?.textContent?.trim() || '';

  // Extract city/sub-market
  const cityElement = document.querySelector(SELECTORS.BUILDING_CITY);
  const subMarketElement = document.querySelector(SELECTORS.BUILDING_SUB_MARKET);

  const city = cityElement?.textContent?.trim() || '';
  const subMarket = subMarketElement?.textContent?.trim() || '';

  const building: Building = {
    name,
    address,
    city: city || subMarket, // Use sub-market as city if city not found
    state: 'CA', // Default to California
  };

  console.log('[Extract] Building info:', building);
  return building;
}

/**
 * Extract suite data from table rows
 */
function extractSuites(): Suite[] {
  console.log('[Extract] Looking for suites...');
  const suites: Suite[] = [];

  // Find all suite rows
  const rows = getAllElements(SELECTORS.SUITE_ROW);
  console.log(`[Extract] Found ${rows.length} potential suite rows`);

  for (const row of rows) {
    // Skip header rows
    if (row.querySelector('th')) continue;

    try {
      // Extract suite number
      const suiteNumElement = row.querySelector(SELECTORS.SUITE_NUMBER);
      const suiteNumText = suiteNumElement?.textContent?.trim();
      if (!suiteNumText) continue;

      const suiteMatch = suiteNumText.match(PATTERNS.SUITE_NUMBER);
      const suiteNumber = suiteMatch ? suiteMatch[1] : suiteNumText;

      // Extract square footage
      const sizeElement = row.querySelector(SELECTORS.SUITE_SIZE);
      const sizeText = sizeElement?.textContent?.trim() || '';
      const squareFootage = extractNumber(sizeText);
      if (!squareFootage) {
        console.log(`[Extract] Skipping suite ${suiteNumber} - no size found`);
        continue;
      }

      // Extract rental rate
      const rateElement = row.querySelector(SELECTORS.SUITE_RATE);
      const rateText = rateElement?.textContent?.trim() || '';
      const rentalRate = extractPrice(rateText) || 'Contact for pricing';

      // Extract status/availability
      const statusElement = row.querySelector(SELECTORS.SUITE_STATUS);
      const statusText = statusElement?.textContent?.trim() || '';
      const isAvailable = /available/i.test(statusText) && !/under construction/i.test(statusText);

      // Extract features
      const featuresElement = row.querySelector(SELECTORS.SUITE_FEATURES);
      const featuresText = featuresElement?.textContent?.trim() || '';
      const featuresMatch = featuresText.match(PATTERNS.FEATURES);
      const features = featuresMatch ? { features: featuresMatch } : undefined;

      // Determine workspace type
      let workspaceType = 'office';
      if (/flex/i.test(featuresText)) workspaceType = 'flex';
      if (/coworking/i.test(featuresText)) workspaceType = 'coworking';

      const suite: Suite = {
        suite_number: suiteNumber,
        square_footage: squareFootage,
        is_available: isAvailable,
        rental_rate: rentalRate,
        workspace_type: workspaceType,
        features,
      };

      // Extract floor number if mentioned
      const floorMatch = statusText.match(PATTERNS.FLOOR_NUMBER);
      if (floorMatch) {
        if (/ground/i.test(floorMatch[0])) {
          suite.floor_number = 1;
        } else if (floorMatch[1]) {
          suite.floor_number = parseInt(floorMatch[1], 10);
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

  const pageType = getPageType();
  console.log('[Capture] Page type:', pageType);

  if (pageType === 'unknown') {
    console.log('[Capture] Unknown page type, skipping');
    return null;
  }

  // Extract building info
  const building = extractBuildingInfo();
  if (!building) {
    console.log('[Capture] No building info found');
    return null;
  }

  // Extract suites
  const suites = extractSuites();
  if (suites.length === 0) {
    console.log('[Capture] No suites found');
  }

  // Extract images
  const images = extractImages();

  const property: CapturedProperty = {
    building,
    suites,
    images,
    sourceUrl: window.location.href,
    capturedAt: new Date().toISOString(),
  };

  console.log('[Capture] Property captured:', property);
  return property;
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
    const response = await chrome.runtime.sendMessage(message);
    console.log('[Capture] Background response:', response);
  } catch (error) {
    console.error('[Capture] Error sending to background:', error);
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
    button.disabled = true;
    button.textContent = '⏳ Capturing...';

    try {
      const property = await capturePropertyData();
      if (property) {
        await sendToBackground(property);
        button.textContent = '✅ Captured!';
        button.style.background = '#28a745';

        setTimeout(() => {
          button.textContent = '📊 Capture Property Data';
          button.style.background = '#da291c';
          button.disabled = false;
        }, 2000);
      } else {
        button.textContent = '❌ No data found';
        button.style.background = '#dc3545';

        setTimeout(() => {
          button.textContent = '📊 Capture Property Data';
          button.style.background = '#da291c';
          button.disabled = false;
        }, 2000);
      }
    } catch (error) {
      console.error('[Capture] Error:', error);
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
