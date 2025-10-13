import { chromium, Browser, Page } from 'playwright';
import { ExtractedProperty, ExtractedSuite, ExtractedCommunity, ExtractedBuilding } from './data-extractor';

export interface BrowserCrawlerConfig {
  headless: boolean;
  timeout: number;
  waitForSelector?: string;
  waitTime?: number;
}

const DEFAULT_CONFIG: BrowserCrawlerConfig = {
  headless: true,
  timeout: 30000,
  waitTime: 5000 // Time to wait for Vue.js to load data
};

/**
 * Browser-based crawler using Playwright to handle JavaScript-rendered content
 */
export class BrowserCrawler {
  private browser: Browser | null = null;
  private config: BrowserCrawlerConfig;

  constructor(config: Partial<BrowserCrawlerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Initialize browser
   */
  async init(): Promise<void> {
    this.browser = await chromium.launch({
      headless: this.config.headless
    });
  }

  /**
   * Close browser
   */
  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Crawl a property page and extract data
   */
  async crawlProperty(url: string): Promise<ExtractedProperty | null> {
    if (!this.browser) {
      await this.init();
    }

    const page = await this.browser!.newPage();

    try {
      console.log(`🌐 Navigating to: ${url}`);
      await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: this.config.timeout
      });

      // Wait for Vue.js app to render
      const waitTime = this.config.waitTime || 5000;
      console.log(`⏳ Waiting ${waitTime}ms for Vue.js to load...`);
      await page.waitForTimeout(waitTime);

      // Try to wait for specific selectors that indicate data has loaded
      try {
        await page.waitForSelector('body', { timeout: 5000 });
      } catch (e) {
        console.log('⚠️  No specific selector found, continuing anyway...');
      }

      // Extract data from the rendered page
      const property = await this.extractDataFromPage(page, url);

      await page.close();
      return property;

    } catch (error) {
      console.error('Error crawling property:', error);
      await page.close();
      return null;
    }
  }

  /**
   * Extract property data from a rendered page
   */
  private async extractDataFromPage(page: Page, url: string): Promise<ExtractedProperty | null> {
    try {
      // Extract market and submarket from URL
      const urlParts = url.split('/');
      const marketIndex = urlParts.indexOf('locations');
      const market = marketIndex >= 0 ? urlParts[marketIndex + 1]?.replace(/-/g, ' ') || 'Orange County' : 'Orange County';
      const subMarket = marketIndex >= 0 ? urlParts[marketIndex + 2]?.replace('.html', '').replace(/-/g, ' ') || 'Irvine' : 'Irvine';

      // Get page content for debugging
      const pageContent = await page.content();
      console.log(`📄 Page content length: ${pageContent.length} characters`);

      // Extract data using page.evaluate to run JavaScript in the browser context
      const extractedData = await page.evaluate(() => {
        const data: any = {
          communityName: '',
          description: '',
          amenities: [],
          suites: [],
          properties: [], // Track individual properties/buildings
          buildingName: '',
          address: '',
          city: '',
          state: 'CA',
          zipCode: ''
        };

        // Try to extract community/property name
        const h1 = document.querySelector('h1');
        if (h1) data.communityName = h1.textContent?.trim() || '';

        // Try alternative selectors for property name
        if (!data.communityName) {
          const propertyName = document.querySelector('.property-name, [data-property-name], .community-name');
          if (propertyName) data.communityName = propertyName.textContent?.trim() || '';
        }

        // Extract description
        const description = document.querySelector('.description, .property-description, [data-description], meta[name="description"]');
        if (description) {
          data.description = description.getAttribute('content') || description.textContent?.trim() || '';
        }

        // Extract amenities
        document.querySelectorAll('.amenity, [data-amenity], .feature, .amenities li').forEach(el => {
          const text = el.textContent?.trim();
          if (text && !data.amenities.includes(text)) {
            data.amenities.push(text);
          }
        });

        // Extract properties from the availability/listing section
        // Look for property cards or listing items
        const propertyCards = document.querySelectorAll('[class*="property"], [class*="listing"], [class*="availability"] > div, .card');

        propertyCards.forEach(card => {
          const property: any = {
            buildingName: '',
            address: '',
            suites: [],
            images: []
          };

          // Extract building/property name - look for headers or titles
          const nameEl = card.querySelector('h2, h3, h4, .property-name, .building-name, [class*="title"]');
          if (nameEl) {
            property.buildingName = nameEl.textContent?.trim() || '';
          }

          // Extract address
          const addressEl = card.querySelector('.address, [class*="address"], [class*="location"]');
          if (addressEl) {
            property.address = addressEl.textContent?.trim() || '';
          }

          // Extract images from the card
          const imgElements = card.querySelectorAll('img');
          imgElements.forEach((img: HTMLImageElement) => {
            const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
            if (src && !src.includes('data:image') && !src.includes('placeholder')) {
              property.images.push({
                url: src,
                alt: img.alt || property.buildingName || 'Property image',
                type: 'exterior' // Default to exterior, could be refined
              });
            }
          });

          // Extract square footage from the card
          const allText = card.textContent || '';
          const sfMatches = allText.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/gi);
          if (sfMatches) {
            sfMatches.forEach(match => {
              const numMatch = match.match(/\d{1,3}(?:,\d{3})*/);
              if (numMatch) {
                const sf = parseInt(numMatch[0].replace(/,/g, ''));
                if (sf > 0) {
                  property.suites.push({
                    squareFootage: sf,
                    buildingName: property.buildingName
                  });
                }
              }
            });
          }

          if (property.buildingName && property.suites.length > 0) {
            data.properties.push(property);
          }
        });

        // Also try the old suite extraction method as fallback
        document.querySelectorAll('[class*="suite"], [class*="space"], [data-suite]').forEach(el => {
          const suite: any = {};

          // Try to extract suite number
          const suiteNum = el.querySelector('[class*="suite-number"], [class*="number"]')?.textContent?.trim() ||
                          el.getAttribute('data-suite-number');
          if (suiteNum) suite.suiteNumber = suiteNum;

          // Try to extract square footage
          const sfElement = el.querySelector('[class*="square"], [class*="size"], [class*="sf"]');
          if (sfElement) {
            const sfText = sfElement.textContent?.trim() || '';
            const sfMatch = sfText.match(/[\d,]+/);
            if (sfMatch) {
              suite.squareFootage = parseInt(sfMatch[0].replace(/,/g, ''));
            }
          }

          // Try to extract floor
          const floorElement = el.querySelector('[class*="floor"]');
          if (floorElement) {
            const floorText = floorElement.textContent?.trim() || '';
            const floorMatch = floorText.match(/\d+/);
            if (floorMatch) {
              suite.floor = parseInt(floorMatch[0]);
            }
          }

          // Try to extract availability
          const availElement = el.querySelector('[class*="availability"], [class*="status"]');
          if (availElement) {
            suite.availability = availElement.textContent?.trim();
          }

          // Try to extract rental rate
          const rateElement = el.querySelector('[class*="rate"], [class*="price"]');
          if (rateElement) {
            const rateText = rateElement.textContent?.trim() || '';
            const rateMatch = rateText.match(/[\d.]+/);
            if (rateMatch) {
              suite.rentalRate = parseFloat(rateMatch[0]);
            }
          }

          if (suite.suiteNumber || suite.squareFootage) {
            data.suites.push(suite);
          }
        });

        // Extract building info
        const buildingNameEl = document.querySelector('.building-name, [data-building-name]');
        if (buildingNameEl) data.buildingName = buildingNameEl.textContent?.trim() || '';

        const addressEl = document.querySelector('.address, .street-address, [data-address]');
        if (addressEl) data.address = addressEl.textContent?.trim() || '';

        // Try to extract from structured data (schema.org)
        const schemaScript = document.querySelector('script[type="application/ld+json"]');
        if (schemaScript && schemaScript.textContent) {
          try {
            const schema = JSON.parse(schemaScript.textContent);
            if (schema.name && !data.communityName) data.communityName = schema.name;
            if (schema.description && !data.description) data.description = schema.description;
            if (schema.address) {
              if (schema.address.streetAddress) data.address = schema.address.streetAddress;
              if (schema.address.addressLocality) data.city = schema.address.addressLocality;
              if (schema.address.addressRegion) data.state = schema.address.addressRegion;
              if (schema.address.postalCode) data.zipCode = schema.address.postalCode;
            }
          } catch (e) {
            // Ignore JSON parse errors
          }
        }

        return data;
      });

      console.log(`📊 Extracted data:`);
      console.log(`   Community: ${extractedData.communityName || '(none)'}`);
      console.log(`   Description: ${extractedData.description ? extractedData.description.substring(0, 50) + '...' : '(none)'}`);
      console.log(`   Amenities: ${extractedData.amenities.length}`);
      console.log(`   Properties: ${extractedData.properties.length}`);
      console.log(`   Suites: ${extractedData.suites.length}`);

      // Count total images across all properties
      const totalImages = extractedData.properties.reduce((sum: number, prop: any) => sum + (prop.images?.length || 0), 0);
      console.log(`   Images: ${totalImages}`);

      // Build community object
      const community: ExtractedCommunity = {
        name: extractedData.communityName || 'Unknown Property',
        description: extractedData.description || undefined,
        amenities: extractedData.amenities.length > 0 ? extractedData.amenities : undefined,
        location: extractedData.address ? {
          address: extractedData.address,
          city: extractedData.city || undefined,
          state: extractedData.state || 'CA',
          zipCode: extractedData.zipCode || undefined
        } : undefined
      };

      // Build building object
      let building: ExtractedBuilding | undefined;
      if (extractedData.buildingName || extractedData.address) {
        building = {
          name: extractedData.buildingName || community.name,
          address: extractedData.address || '',
          city: extractedData.city || '',
          state: extractedData.state || 'CA',
          zipCode: extractedData.zipCode || ''
        };
      }

      // Build suites array - combine from both properties and suites
      const suites: ExtractedSuite[] = [];
      const allImages: any[] = [];

      // Add suites from properties
      extractedData.properties.forEach((prop: any, idx: number) => {
        // Collect property images
        if (prop.images && prop.images.length > 0) {
          allImages.push(...prop.images);
        }

        prop.suites.forEach((suite: any, suiteIdx: number) => {
          suites.push({
            suiteNumber: `${prop.buildingName} - ${suiteIdx + 1}`,
            squareFootage: suite.squareFootage || 0,
            availability: 'Available', // Default availability
            images: prop.images && prop.images.length > 0 ? prop.images : undefined
          });
        });
      });

      // Add suites from traditional extraction
      extractedData.suites.forEach((s: any) => {
        suites.push({
          suiteNumber: s.suiteNumber || 'N/A',
          squareFootage: s.squareFootage || 0,
          floor: s.floor,
          availability: s.availability,
          rentalRate: s.rentalRate
        });
      });

      return {
        community,
        building,
        suites,
        market: market.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        subMarket: subMarket.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
        images: allImages.length > 0 ? allImages : undefined
      };

    } catch (error) {
      console.error('Error extracting data from page:', error);
      return null;
    }
  }

  /**
   * Take a screenshot of the page for debugging
   */
  async screenshot(url: string, path: string): Promise<void> {
    if (!this.browser) {
      await this.init();
    }

    const page = await this.browser!.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    const waitTime = this.config.waitTime || 5000;
    await page.waitForTimeout(waitTime);
    await page.screenshot({ path, fullPage: true });
    await page.close();
    console.log(`📸 Screenshot saved to: ${path}`);
  }
}

/**
 * Convenience function to crawl a single property with browser
 */
export async function crawlPropertyWithBrowser(url: string): Promise<ExtractedProperty | null> {
  const crawler = new BrowserCrawler();
  try {
    const property = await crawler.crawlProperty(url);
    await crawler.close();
    return property;
  } catch (error) {
    await crawler.close();
    throw error;
  }
}
