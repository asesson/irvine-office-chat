/**
 * Test crawling an individual building/community page to find floor plans
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium } from 'playwright';

async function testBuildingPage() {
  console.log('🏢 Testing Individual Building Page Crawl');
  console.log('='.repeat(60));

  // Try several possible URL patterns for Eastgate (first property in list)
  const testUrls = [
    'https://www.irvinecompanyoffice.com/communities/eastgate/',
    'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc/eastgate.html',
    'https://www.irvinecompanyoffice.com/locations/san-diego/eastgate.html',
    'https://www.irvinecompanyoffice.com/properties/eastgate/',
    'https://www.irvinecompanyoffice.com/buildings/eastgate/',
  ];

  const browser = await chromium.launch({ headless: false });

  for (const testUrl of testUrls) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Testing URL: ${testUrl}`);
    console.log('='.repeat(60));

    const page = await browser.newPage();

    try {
      const response = await page.goto(testUrl, {
        waitUntil: 'networkidle',
        timeout: 10000
      });

      if (!response || response.status() === 404) {
        console.log('❌ Page not found (404)');
        await page.close();
        continue;
      }

      console.log(`✅ Page loaded! Status: ${response.status()}`);

      // Wait for content to load
      await page.waitForTimeout(5000);

      // Check for floor plan images
      const floorPlans = await page.evaluate(() => {
        const images: Array<{ src: string; alt: string; context: string }> = [];
        const imgTags = document.querySelectorAll('img');

        imgTags.forEach(img => {
          const src = img.src || '';
          const alt = img.alt || '';
          const className = img.className || '';

          // Look for floor plan indicators
          const isFloorPlan =
            alt.toLowerCase().includes('floor') ||
            alt.toLowerCase().includes('plan') ||
            src.toLowerCase().includes('floorplan') ||
            src.toLowerCase().includes('floor-plan') ||
            className.toLowerCase().includes('floor') ||
            className.toLowerCase().includes('plan');

          if (isFloorPlan) {
            // Get some context
            let context = '';
            const parent = img.closest('[class*="floor"], [class*="plan"], .gallery, .images');
            if (parent) {
              context = parent.className || '';
            }

            images.push({ src, alt, context });
          }
        });

        // Also look for all images to see what's available
        const allImageCount = document.querySelectorAll('img').length;

        return {
          floorPlans: images,
          totalImages: allImageCount
        };
      });

      console.log(`\n📊 Results:`);
      console.log(`   Total images on page: ${floorPlans.totalImages}`);
      console.log(`   Floor plan images: ${floorPlans.floorPlans.length}`);

      if (floorPlans.floorPlans.length > 0) {
        console.log(`\n🗺️  Floor Plans Found:`);
        floorPlans.floorPlans.forEach((img, idx) => {
          console.log(`\n   ${idx + 1}. ${img.alt || '(no alt text)'}`);
          console.log(`      URL: ${img.src.substring(0, 80)}...`);
          console.log(`      Context: ${img.context}`);
        });

        // Take screenshot
        await page.screenshot({ path: '/tmp/building-with-floorplans.png', fullPage: true });
        console.log(`\n   📸 Screenshot saved to /tmp/building-with-floorplans.png`);

        // Success! We found floor plans
        console.log(`\n✨ SUCCESS! Found building page with floor plans!`);
        await page.close();
        await browser.close();
        return;
      } else {
        console.log(`\n   ℹ️  No floor plans found on this page`);
      }

      await page.close();

    } catch (error: any) {
      console.log(`❌ Error: ${error.message}`);
      await page.close();
    }
  }

  await browser.close();
  console.log(`\n${'='.repeat(60)}`);
  console.log('❌ No valid building pages with floor plans found');
  console.log('💡 Floor plans may not be available as separate pages');
}

testBuildingPage()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
