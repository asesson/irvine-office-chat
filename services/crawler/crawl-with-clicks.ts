/**
 * Enhanced crawler that clicks into individual property pages
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium, Page } from 'playwright';

async function crawlWithClicks() {
  console.log('🌐 Crawling La Jolla UTC with property page navigation');
  console.log('='.repeat(60));

  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    // Navigate to the main page
    const mainUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html';
    console.log(`\n📍 Navigating to: ${mainUrl}`);
    await page.goto(mainUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(10000); // Wait for Vue.js

    // Find all "VIEW AVAILABILITY" buttons
    console.log('\n🔍 Finding property links...');
    const propertyLinks = await page.evaluate(() => {
      const links: Array<{ name: string; url: string | null }> = [];

      // Look for property cards and their links
      const buttons = document.querySelectorAll('.availabilities-viewer__group-view__item__btn');

      buttons.forEach((button) => {
        const card = button.closest('.availabilities-viewer__group-view__item');
        if (card) {
          const nameElement = card.querySelector('.availabilities-viewer__group-view__item__header h3');
          const name = nameElement?.textContent?.trim() || 'Unknown Property';

          // Get the href from the button or link
          const link = button.getAttribute('href') ||
                      button.closest('a')?.getAttribute('href');

          if (link) {
            links.push({ name, url: link });
          }
        }
      });

      return links;
    });

    console.log(`\n✅ Found ${propertyLinks.length} properties:`);
    propertyLinks.forEach((prop, idx) => {
      console.log(`   ${idx + 1}. ${prop.name}`);
      console.log(`      ${prop.url || '(no URL)'}`);
    });

    // Take screenshot
    await page.screenshot({ path: '/tmp/main-page.png', fullPage: true });
    console.log('\n📸 Screenshot saved to /tmp/main-page.png');

    // Try clicking the first property to see what happens
    if (propertyLinks.length > 0) {
      console.log(`\n\n${'='.repeat(60)}`);
      console.log(`Testing navigation to first property: ${propertyLinks[0].name}`);
      console.log('='.repeat(60));

      // Click the first button
      const firstButton = await page.$('.availabilities-viewer__group-view__item__btn');
      if (firstButton) {
        await firstButton.click();
        await page.waitForTimeout(5000); // Wait for any navigation or modal

        const currentUrl = page.url();
        console.log(`\nCurrent URL: ${currentUrl}`);

        // Check if we navigated to a new page or if a modal appeared
        const modalVisible = await page.evaluate(() => {
          const modals = document.querySelectorAll('[role="dialog"], .modal, [class*="modal"]');
          return modals.length > 0;
        });

        if (modalVisible) {
          console.log('✅ Modal appeared (accordion behavior)');

          // Extract data from the expanded view
          const suiteData = await page.evaluate(() => {
            const suites: Array<{
              suiteNumber: string;
              squareFootage: number;
              floor?: string;
              availability?: string;
            }> = [];

            // Look for suite listings in the expanded view
            const suiteRows = document.querySelectorAll('[class*="suite"], [class*="space"], tr');

            suiteRows.forEach(row => {
              const text = row.textContent || '';

              // Try to extract suite number
              const suiteMatch = text.match(/(?:Suite|Space|#)\s*([A-Z0-9-]+)/i);

              // Try to extract square footage
              const sfMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

              if (suiteMatch && sfMatch) {
                suites.push({
                  suiteNumber: suiteMatch[1],
                  squareFootage: parseInt(sfMatch[1].replace(/,/g, '')),
                  availability: text.includes('Available') ? 'Available' :
                              text.includes('Leased') ? 'Leased' : undefined
                });
              }
            });

            return suites;
          });

          console.log(`\n📦 Found ${suiteData.length} suites in expanded view:`);
          suiteData.forEach((suite, idx) => {
            console.log(`   ${idx + 1}. Suite ${suite.suiteNumber}: ${suite.squareFootage} sq ft - ${suite.availability || 'Unknown'}`);
          });

        } else if (currentUrl !== mainUrl) {
          console.log('✅ Navigated to detail page');

          // Extract suites from the detail page
          const detailData = await extractDetailPage(page);
          console.log('\n📊 Detail page data:', JSON.stringify(detailData, null, 2));
        } else {
          console.log('❌ No navigation or modal detected');
        }

        // Take screenshot of result
        await page.screenshot({ path: '/tmp/after-click.png', fullPage: true });
        console.log('\n📸 Screenshot saved to /tmp/after-click.png');
      }
    }

  } catch (error) {
    console.error('\n❌ Error:', error);
  } finally {
    await browser.close();
    console.log('\n🔒 Browser closed');
  }
}

async function extractDetailPage(page: Page) {
  return await page.evaluate(() => {
    const data: any = {
      title: document.querySelector('h1')?.textContent?.trim(),
      address: document.querySelector('[class*="address"]')?.textContent?.trim(),
      suites: [],
      images: []
    };

    // Extract suite listings
    const suiteElements = document.querySelectorAll('[class*="suite"], [class*="availability"], table tr');
    suiteElements.forEach(el => {
      const text = el.textContent || '';
      const suiteMatch = text.match(/(?:Suite|Space|#)\s*([A-Z0-9-]+)/i);
      const sfMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

      if (suiteMatch && sfMatch) {
        data.suites.push({
          suiteNumber: suiteMatch[1],
          squareFootage: parseInt(sfMatch[1].replace(/,/g, ''))
        });
      }
    });

    // Extract images
    const imgElements = document.querySelectorAll('img');
    imgElements.forEach(img => {
      const src = img.src;
      if (src && !src.includes('data:image') && img.width > 100 && img.height > 100) {
        data.images.push({
          url: src,
          alt: img.alt || ''
        });
      }
    });

    return data;
  });
}

crawlWithClicks()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
