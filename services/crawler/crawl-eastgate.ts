/**
 * Crawl Eastgate building page to extract real suite data
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium } from 'playwright';

interface Suite {
  suiteNumber: string;
  squareFootage: number;
  floor?: string;
  availability?: string;
  rentalRate?: string;
}

async function crawlEastgate() {
  console.log('🏢 Crawling Eastgate Building');
  console.log('='.repeat(60));

  const buildingUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc/eastgate.html';
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log(`\n📍 Navigating to: ${buildingUrl}`);
    await page.goto(buildingUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(10000); // Wait for Vue.js

    // Extract building info
    const buildingInfo = await page.evaluate(() => {
      const name = document.querySelector('h1')?.textContent?.trim();
      const address = document.querySelector('[class*="address"], .location')?.textContent?.trim();

      return { name, address };
    });

    console.log(`\n✅ Building: ${buildingInfo.name || 'Unknown'}`);
    console.log(`   Address: ${buildingInfo.address || 'Not found'}`);

    // Extract suite data from the availability table
    const suites: Suite[] = await page.evaluate(() => {
      const suiteData: Suite[] = [];

      // Look for availability table rows
      const rows = document.querySelectorAll('table tr, [class*="availability"] [class*="row"], [class*="suite-row"]');

      rows.forEach(row => {
        const text = row.textContent || '';
        const cells = row.querySelectorAll('td, [class*="cell"]');

        // Try to extract suite number - look for "Suite XXX" or "#XXX" patterns
        const suiteMatch = text.match(/(?:Suite|Space|#)\s*([A-Z0-9-]+)/i) ||
                          text.match(/\b([0-9]{3,4}[A-Z]?)\b/); // Match 3-4 digit numbers possibly followed by letter

        // Extract square footage
        const sfMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

        // Extract availability status
        let availability = 'Unknown';
        if (text.toLowerCase().includes('available')) availability = 'Available';
        else if (text.toLowerCase().includes('leased')) availability = 'Leased';
        else if (text.toLowerCase().includes('occupied')) availability = 'Occupied';

        // Extract floor if present
        const floorMatch = text.match(/(?:Floor|Fl\.?)\s*([0-9]+)/i);

        // Extract rental rate if present
        const rateMatch = text.match(/\$\s*(\d+(?:\.\d{2})?)/);

        if (suiteMatch && sfMatch) {
          suiteData.push({
            suiteNumber: suiteMatch[1],
            squareFootage: parseInt(sfMatch[1].replace(/,/g, '')),
            floor: floorMatch ? floorMatch[1] : undefined,
            availability,
            rentalRate: rateMatch ? `$${rateMatch[1]}` : undefined
          });
        }
      });

      // If no suites found in tables, try alternative selectors
      if (suiteData.length === 0) {
        const allText = document.body.textContent || '';
        const lines = allText.split('\n');

        lines.forEach(line => {
          const suiteMatch = line.match(/(?:Suite|Space)\s*([A-Z0-9-]+)/i);
          const sfMatch = line.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

          if (suiteMatch && sfMatch) {
            suiteData.push({
              suiteNumber: suiteMatch[1],
              squareFootage: parseInt(sfMatch[1].replace(/,/g, '')),
              availability: line.toLowerCase().includes('available') ? 'Available' : 'Unknown'
            });
          }
        });
      }

      return suiteData;
    });

    console.log(`\n📦 Found ${suites.length} suites:`);
    suites.forEach((suite, idx) => {
      console.log(`   ${idx + 1}. Suite ${suite.suiteNumber}: ${suite.squareFootage.toLocaleString()} sq ft`);
      console.log(`      Floor: ${suite.floor || 'N/A'} | Status: ${suite.availability || 'Unknown'} | Rate: ${suite.rentalRate || 'Contact'}`);
    });

    // Extract images specific to this building
    const images = await page.evaluate(() => {
      const imgs: Array<{ url: string; alt: string; type: string }> = [];

      const imgElements = document.querySelectorAll('img');
      imgElements.forEach((img: HTMLImageElement) => {
        const src = img.src;
        const alt = img.alt || '';

        if (src &&
            !src.includes('data:image') &&
            !src.includes('placeholder') &&
            img.naturalWidth > 100 &&
            img.naturalHeight > 100) {

          let type = 'exterior';
          const altLower = alt.toLowerCase();
          if (altLower.includes('floor') || altLower.includes('plan')) type = 'floorplan';
          else if (altLower.includes('interior') || altLower.includes('office')) type = 'interior';
          else if (altLower.includes('amenity') || altLower.includes('lobby')) type = 'amenity';

          imgs.push({ url: src, alt, type });
        }
      });

      return imgs;
    });

    console.log(`\n🖼️  Found ${images.length} images for this building`);
    images.slice(0, 5).forEach((img, idx) => {
      console.log(`   ${idx + 1}. [${img.type}] ${img.alt.substring(0, 60) || '(no alt)'}...`);
    });

    // Take screenshot
    await page.screenshot({ path: '/tmp/eastgate-suites.png', fullPage: true });
    console.log(`\n📸 Screenshot saved to /tmp/eastgate-suites.png`);

    // Return the data
    return {
      building: buildingInfo,
      suites,
      images
    };

  } catch (error) {
    console.error('\n❌ Error:', error);
    throw error;
  } finally {
    await browser.close();
    console.log('\n🔒 Browser closed');
  }
}

crawlEastgate()
  .then((data) => {
    console.log('\n' + '='.repeat(60));
    console.log('✨ Crawl complete!');
    console.log(`   Building: ${data.building.name || 'Unknown'}`);
    console.log(`   Suites: ${data.suites.length}`);
    console.log(`   Images: ${data.images.length}`);
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
