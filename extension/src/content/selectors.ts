/**
 * CSS Selectors for extracting data from Irvine Company Office website
 * Based on the actual website structure
 */

export const SELECTORS = {
  // Property listing page
  PROPERTY_CARD: '.property-card, [data-property], .building-card',

  // Building information
  BUILDING_NAME: 'h1, .building-name, [data-building-name]',
  BUILDING_ADDRESS: '.address, [data-address], .location',
  BUILDING_CITY: '.city, [data-city]',
  BUILDING_SUB_MARKET: '.sub-market, [data-sub-market], .market',

  // Suite table/list
  SUITE_TABLE: 'table',
  SUITE_ROW: 'tr[data-suite], tbody tr, .suite-row',
  SUITE_NUMBER: 'td:nth-child(1), .suite-number, [data-suite-number]',
  SUITE_SIZE: 'td:nth-child(2), .sq-ft, .square-footage, [data-size]',
  SUITE_RATE: 'td:nth-child(3), .rate, [data-rate]',
  SUITE_CONFIG: 'td:nth-child(4), .config, .configuration',
  SUITE_FEATURES: 'td:nth-child(5), .features, .suite-features',
  SUITE_STATUS: 'td:nth-child(6), .status, .availability, [data-status]',

  // Images and documents
  FLOOR_PLAN_LINK: 'a[href*="floor"], a[href*="plan"], .floor-plan, [data-floor-plan]',
  PHOTO_LINK: 'a[href*="photo"], a[href*="image"], .photos, [data-photos]',
  VR_TOUR_LINK: 'a[href*="tour"], a[href*="vr"], .vr-tour, [data-vr-tour]',
  BROCHURE_LINK: 'a[href*="brochure"], a[href*="pdf"], .brochure, [data-brochure]',

  // Images
  BUILDING_IMAGE: '.building-image img, .property-image img, img[alt*="building"]',
  SUITE_IMAGE: '.suite-image img, img[alt*="suite"]',
  ALL_IMAGES: 'img[src*="property"], img[src*="suite"], img[src*="building"]',

  // Availability page specific
  AVAILABILITIES_SECTION: '#availabilities, .availabilities-section, [data-section="availabilities"]',
  AVAILABILITY_ITEM: '.availability-item, [data-availability]',

  // Property detail page
  PROPERTY_DETAILS: '.property-details, .building-details, [data-details]',
  FEATURES_LIST: '.features-list, .amenities-list, ul.features',
  FEATURE_ITEM: 'li, .feature-item',

  // Pagination
  NEXT_PAGE: 'a[rel="next"], .next-page, button:contains("Next")',
  PAGE_NUMBER: '.page-number, [data-page]',
} as const;

/**
 * Data attributes that may contain structured data
 */
export const DATA_ATTRIBUTES = {
  SUITE: 'data-suite',
  SUITE_ID: 'data-suite-id',
  BUILDING: 'data-building',
  BUILDING_ID: 'data-building-id',
  PROPERTY: 'data-property',
  SIZE: 'data-size',
  RATE: 'data-rate',
  STATUS: 'data-status',
  AVAILABLE: 'data-available',
  FEATURES: 'data-features',
} as const;

/**
 * Patterns for text extraction and parsing
 */
export const PATTERNS = {
  // Square footage: "6,238" or "6238 sq ft"
  SQUARE_FOOTAGE: /[\d,]+(?:\s*(?:sq\.?\s*ft\.?|sf))?/i,

  // Rate: "$4.30 FSG+E" or "$4.20/SF/Month"
  RENTAL_RATE: /\$[\d.]+(?:\s*(?:FSG\+E|\/SF\/Month|per sq ft))?/i,

  // Suite number: "180", "Suite 310", "#320"
  SUITE_NUMBER: /(?:Suite\s*)?#?(\d+[A-Z]?)/i,

  // Floor number: "Ground Floor", "Floor 3", "3rd Floor"
  FLOOR_NUMBER: /(?:Ground|Floor|(\d+)(?:st|nd|rd|th)?)\s*Floor/i,

  // Availability: "Available", "Call to Show", "Under Construction"
  AVAILABILITY_STATUS: /(Available|Call to Show|Under Construction|Coming Soon|Occupied)/i,

  // Configuration number: "26,219"
  CONFIG_NUMBER: /[\d,]+/,

  // Features: "Flex+", "Ground Floor", "Outdoor Space"
  FEATURES: /(?:Flex\+?|Ground Floor|Outdoor Space|EV Charging|Fitness Center|On-?site Dining)/gi,
} as const;

/**
 * URL patterns for identifying page types
 */
export const URL_PATTERNS = {
  PROPERTY_LISTING: /\/properties\/?$/i,
  PROPERTY_DETAIL: /\/properties\/[a-z0-9-]+/i,
  AVAILABILITIES: /\/availabilities/i,
  BUILDING_DETAIL: /\/buildings\/[a-z0-9-]+/i,
  MARKET: /\/markets\/[a-z0-9-]+/i,
} as const;

/**
 * Helper to check if element exists
 */
export function elementExists(selector: string, context: Document | Element = document): boolean {
  return context.querySelector(selector) !== null;
}

/**
 * Helper to get text content safely
 */
export function getTextContent(selector: string, context: Document | Element = document): string | null {
  const element = context.querySelector(selector);
  return element?.textContent?.trim() || null;
}

/**
 * Helper to get all matching elements
 */
export function getAllElements(selector: string, context: Document | Element = document): Element[] {
  return Array.from(context.querySelectorAll(selector));
}

/**
 * Helper to extract number from text
 */
export function extractNumber(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, '');
  const match = cleaned.match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

/**
 * Helper to extract price from text (returns numeric value only)
 */
export function extractPrice(text: string): number | null {
  const match = text.match(/\$?([\d.]+)/);
  if (!match) return null;
  const price = parseFloat(match[1]);
  return isNaN(price) ? null : price;
}
