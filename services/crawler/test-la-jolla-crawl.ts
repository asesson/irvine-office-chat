/**
 * Test script to crawl La Jolla UTC page and display results
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { BrowserCrawler } from './browser-crawler';

async function testLaJollaCrawl() {
  console.log('🧪 Testing La Jolla UTC Crawl');
  console.log('='.repeat(60));

  const testUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html';
  console.log(`URL: ${testUrl}\n`);

  const crawler = new BrowserCrawler({
    headless: false,  // Show browser for debugging
    waitTime: 10000   // Wait 10 seconds for Vue.js to load
  });

  try {
    console.log('1️⃣  Initializing browser...');
    await crawler.init();
    console.log('✅ Browser initialized\n');

    // Take a screenshot for debugging
    console.log('📸 Taking screenshot...');
    await crawler.screenshot(testUrl, '/tmp/la-jolla-utc.png');
    console.log('Screenshot saved to /tmp/la-jolla-utc.png\n');

    // Crawl the property
    console.log('2️⃣  Crawling La Jolla UTC page...');
    const property = await crawler.crawlProperty(testUrl);

    if (!property) {
      console.log('❌ Failed to extract property data');
      await crawler.close();
      return;
    }

    console.log('\n✅ Property data extracted!\n');
    console.log('📊 Extracted Data:');
    console.log('='.repeat(60));
    console.log(JSON.stringify(property, null, 2));
    console.log('='.repeat(60));

    console.log('\n📝 Summary:');
    console.log('  Community:', property.community.name);
    console.log('  Market:', property.market);
    console.log('  SubMarket:', property.subMarket);
    console.log('  Description:', property.community.description?.substring(0, 150) || '(none)');
    console.log('  Amenities found:', property.community.amenities?.length || 0);
    console.log('  Suites found:', property.suites.length);
    console.log('  Images found:', property.images?.length || 0);

    if (property.building) {
      console.log('  Building:', property.building.name);
      console.log('  Address:', property.building.address);
    }

    if (property.images && property.images.length > 0) {
      console.log('\n🖼️  First 3 Images:');
      property.images.slice(0, 3).forEach((image, idx) => {
        console.log(`  ${idx + 1}. ${image.alt}`);
        console.log(`     Type: ${image.type || 'N/A'}`);
        console.log(`     URL: ${image.url.substring(0, 80)}${image.url.length > 80 ? '...' : ''}`);
      });
    }

    if (property.suites.length > 0) {
      console.log('\n🏢 First 3 Suites:');
      property.suites.slice(0, 3).forEach((suite, idx) => {
        console.log(`  ${idx + 1}. Suite ${suite.suiteNumber}`);
        console.log(`     Square Footage: ${suite.squareFootage || 'N/A'}`);
        console.log(`     Floor: ${suite.floor || 'N/A'}`);
        console.log(`     Rental Rate: ${suite.rentalRate ? `$${suite.rentalRate}` : 'N/A'}`);
        console.log(`     Availability: ${suite.availability || 'N/A'}`);
        console.log(`     Images: ${suite.images?.length || 0}`);
      });
    }

    console.log('\n' + '='.repeat(60));
    console.log('✨ Crawl complete!');

  } catch (error) {
    console.error('\n❌ Error:', error);
  } finally {
    await crawler.close();
    console.log('🔒 Browser closed');
  }
}

testLaJollaCrawl()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
