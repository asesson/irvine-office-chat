/**
 * Test clicking a property to see what happens
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium } from 'playwright';

async function testPropertyClick() {
  console.log('🖱️  Testing property click behavior');
  console.log('='.repeat(60));

  const testUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html';
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1️⃣  Navigating to page...');
    await page.goto(testUrl, { waitUntil: 'networkidle' });
    console.log('⏳ Waiting for Vue.js to load...');
    await page.waitForTimeout(10000);

    // Find the first "VIEW AVAILABILITY" button
    console.log('\n2️⃣  Looking for VIEW AVAILABILITY buttons...');
    const buttons = await page.$$('.availabilities-viewer__group-view__item__btn');
    console.log(`Found ${buttons.length} buttons`);

    if (buttons.length > 0) {
      console.log('\n3️⃣  Clicking first button...');
      await buttons[0].click();
      
      // Wait for navigation or content change
      await page.waitForTimeout(3000);
      
      const currentUrl = page.url();
      console.log(`Current URL: ${currentUrl}`);
      
      // Take a screenshot
      await page.screenshot({ path: '/tmp/after-click.png', fullPage: true });
      console.log('Screenshot saved to /tmp/after-click.png');
      
      // Check if we're on a new page or if content expanded
      if (currentUrl !== testUrl) {
        console.log('\n✅ Navigated to new page!');
        console.log('Extracting data from detail page...');
        
        // Look for floor plans
        const floorPlanImages = await page.evaluate(() => {
          const images: Array<{ src: string; alt: string }> = [];
          const imgTags = document.querySelectorAll('img');
          
          imgTags.forEach(img => {
            const src = img.src || '';
            const alt = img.alt || '';
            if (src && (
              alt.toLowerCase().includes('floor') ||
              alt.toLowerCase().includes('plan') ||
              src.toLowerCase().includes('floorplan') ||
              src.toLowerCase().includes('floor-plan')
            )) {
              images.push({ src, alt });
            }
          });
          
          return images;
        });
        
        console.log(`\n🗺️  Found ${floorPlanImages.length} floor plan images:`);
        floorPlanImages.forEach((img, idx) => {
          console.log(`${idx + 1}. ${img.alt}`);
          console.log(`   ${img.src.substring(0, 80)}...`);
        });
      } else {
        console.log('\n📋 Content expanded on same page (accordion behavior)');
      }
      
      // Keep browser open for inspection
      console.log('\n⏸️  Keeping browser open for 10 seconds...');
      await page.waitForTimeout(10000);
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await browser.close();
    console.log('🔒 Browser closed');
  }
}

testPropertyClick()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
