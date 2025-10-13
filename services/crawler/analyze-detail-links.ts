/**
 * Script to analyze the La Jolla UTC page and extract property detail page links
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { chromium } from 'playwright';

async function analyzeDetailLinks() {
  console.log('🔍 Analyzing La Jolla UTC page for property detail links');
  console.log('='.repeat(60));

  const testUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html';
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('1️⃣  Navigating to page...');
    await page.goto(testUrl, { waitUntil: 'networkidle' });
    console.log('⏳ Waiting for Vue.js to load...');
    await page.waitForTimeout(10000);

    // First, let's get a list of all element classes to understand the structure
    const classInfo = await page.evaluate(() => {
      const allElements = document.querySelectorAll('*');
      const classSet = new Set<string>();

      allElements.forEach((el: Element) => {
        if (el.className && typeof el.className === 'string') {
          el.className.split(' ').forEach(cls => {
            if (cls && (
              cls.toLowerCase().includes('availab') ||
              cls.toLowerCase().includes('property') ||
              cls.toLowerCase().includes('listing') ||
              cls.toLowerCase().includes('card') ||
              cls.toLowerCase().includes('result')
            )) {
              classSet.add(cls);
            }
          });
        }
      });

      return Array.from(classSet);
    });

    console.log(`\n🔍 Found relevant CSS classes:`);
    classInfo.forEach(cls => console.log(`   - ${cls}`));

    // Now extract links from all anchor tags
    const allLinks = await page.evaluate(() => {
      const links: Array<{ text: string; href: string; classes: string }> = [];
      const anchorTags = document.querySelectorAll('a[href]');

      anchorTags.forEach((a: Element) => {
        const href = (a as HTMLAnchorElement).href;
        const text = a.textContent?.trim() || '';
        const classes = a.className || '';

        // Only include links that might be property detail pages
        if (href.includes('communities/') || href.includes('buildings/') ||
            text.toLowerCase().includes('view') || text.toLowerCase().includes('availability')) {
          links.push({ text, href, classes });
        }
      });

      return links;
    });

    console.log(`\n🔗 Found ${allLinks.length} potential property links`);

    const propertyData = allLinks;

    console.log(`\n📊 Found ${propertyData.length} properties:\n`);

    propertyData.forEach((prop, idx) => {
      console.log(`${idx + 1}. "${prop.text}"`);
      console.log(`   Link: ${prop.href}`);
      console.log(`   Classes: ${prop.classes || '(none)'}`);
      console.log('');
    });

    console.log('='.repeat(60));
    console.log(`✨ Total property detail page URLs: ${propertyData.length}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await browser.close();
    console.log('🔒 Browser closed');
  }
}

analyzeDetailLinks()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
