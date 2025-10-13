/**
 * Analyze all images on the Eastgate building page
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium } from 'playwright';

async function analyzeEastgateImages() {
  console.log('🖼️  Analyzing Images on Eastgate Page');
  console.log('='.repeat(60));

  const testUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc/eastgate.html';
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    await page.goto(testUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(10000); // Wait for Vue.js

    // Extract comprehensive image data
    const imageData = await page.evaluate(() => {
      const images: Array<{
        src: string;
        alt: string;
        width: number;
        height: number;
        className: string;
        parentClass: string;
      }> = [];

      const imgTags = document.querySelectorAll('img');

      imgTags.forEach(img => {
        const src = img.src || '';
        const alt = img.alt || '';
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        const className = img.className || '';

        let parentClass = '';
        const parent = img.parentElement;
        if (parent) {
          parentClass = parent.className || '';
        }

        // Skip tiny images (likely icons)
        if (width > 100 && height > 100 && src && !src.includes('data:image')) {
          images.push({
            src,
            alt,
            width,
            height,
            className,
            parentClass
          });
        }
      });

      return images;
    });

    console.log(`\n📊 Found ${imageData.length} substantial images (>100x100px)\n`);

    // Categorize images
    const categories = {
      exterior: [] as typeof imageData,
      interior: [] as typeof imageData,
      amenity: [] as typeof imageData,
      floorPlan: [] as typeof imageData,
      other: [] as typeof imageData
    };

    imageData.forEach(img => {
      const altLower = img.alt.toLowerCase();
      const srcLower = img.src.toLowerCase();

      if (altLower.includes('floor') || altLower.includes('plan') || srcLower.includes('floorplan')) {
        categories.floorPlan.push(img);
      } else if (altLower.includes('exterior') || altLower.includes('building') || altLower.includes('aerial')) {
        categories.exterior.push(img);
      } else if (altLower.includes('interior') || altLower.includes('office') || altLower.includes('workspace')) {
        categories.interior.push(img);
      } else if (altLower.includes('amenity') || altLower.includes('fitness') || altLower.includes('lobby')) {
        categories.amenity.push(img);
      } else {
        categories.other.push(img);
      }
    });

    console.log('📂 Image Categories:');
    console.log(`   Exterior: ${categories.exterior.length}`);
    console.log(`   Interior: ${categories.interior.length}`);
    console.log(`   Amenity: ${categories.amenity.length}`);
    console.log(`   Floor Plan: ${categories.floorPlan.length}`);
    console.log(`   Other/Uncategorized: ${categories.other.length}`);

    // Show first 5 images from each category
    Object.entries(categories).forEach(([category, images]) => {
      if (images.length > 0) {
        console.log(`\n${category.toUpperCase()} (showing first 3):`);
        images.slice(0, 3).forEach((img, idx) => {
          console.log(`   ${idx + 1}. ${img.alt || '(no alt)'} [${img.width}x${img.height}]`);
          console.log(`      ${img.src.substring(0, 80)}...`);
        });
      }
    });

    // Take screenshot
    await page.screenshot({ path: '/tmp/eastgate-page.png', fullPage: true });
    console.log(`\n📸 Screenshot saved to /tmp/eastgate-page.png`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await browser.close();
  }
}

analyzeEastgateImages()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
