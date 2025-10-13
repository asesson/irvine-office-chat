/**
 * Test script for browser-based crawler using Playwright
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { BrowserCrawler } from './browser-crawler';
import { validatePropertyData } from './data-extractor';
import { seedProperty } from './database-seeder';
import { generatePropertyEmbeddings } from './embeddings-generator';

async function testBrowserCrawler() {
  console.log('🧪 Testing Browser Crawler with Playwright');
  console.log('='.repeat(60));

  const testUrl = 'https://www.irvinecompanyoffice.com/locations/orange-county.html';
  console.log(`URL: ${testUrl}\n`);

  const crawler = new BrowserCrawler({
    headless: true,  // Set to false to see the browser
    waitTime: 8000   // Wait 8 seconds for Vue.js to load
  });

  try {
    // Step 1: Initialize browser
    console.log('1️⃣  Initializing browser...');
    await crawler.init();
    console.log('✅ Browser initialized\n');

    // Optional: Take a screenshot for debugging
    console.log('📸 Taking screenshot for debugging...');
    await crawler.screenshot(testUrl, '/tmp/irvine-company-page.png');
    console.log('');

    // Step 2: Crawl the property
    console.log('2️⃣  Crawling property page...');
    const property = await crawler.crawlProperty(testUrl);

    if (!property) {
      console.log('❌ Failed to extract property data');
      await crawler.close();
      return;
    }

    console.log('\n✅ Property data extracted!\n');
    console.log('Extracted Data:');
    console.log('  Community:', property.community.name);
    console.log('  Market:', property.market);
    console.log('  SubMarket:', property.subMarket);
    console.log('  Description:', property.community.description?.substring(0, 100) || '(none)');
    console.log('  Amenities:', property.community.amenities?.length || 0);
    console.log('  Suites:', property.suites.length);

    if (property.building) {
      console.log('  Building:', property.building.name);
      console.log('  Address:', property.building.address);
    }

    // Validate property data
    const isValid = validatePropertyData(property);
    console.log('\n3️⃣  Validating property data...');

    if (!isValid) {
      console.log('⚠️  Property data is not valid (missing required fields or no suites)');
      console.log('   This is expected since the Irvine Company site uses a Vue.js app');
      console.log('   that loads suite data dynamically via API calls.\n');
      console.log('📋 Full extracted data:');
      console.log(JSON.stringify(property, null, 2));
      await crawler.close();
      return;
    }

    console.log('✅ Property data is valid\n');

    // Step 4: Seed to database
    console.log('4️⃣  Seeding to database...');
    const seedResult = await seedProperty(property);

    if (!seedResult.success) {
      console.log('❌ Seeding failed:', seedResult.error);
      await crawler.close();
      return;
    }

    console.log('✅ Seeded to database');
    console.log('   Market ID:', seedResult.insertedIds?.marketId);
    console.log('   SubMarket ID:', seedResult.insertedIds?.subMarketId);
    console.log('   Community ID:', seedResult.insertedIds?.communityId);
    console.log('   Building ID:', seedResult.insertedIds?.buildingId);
    console.log('   Suite IDs:', seedResult.insertedIds?.suiteIds?.length);

    // Step 5: Generate embeddings
    if (seedResult.insertedIds) {
      console.log('\n5️⃣  Generating embeddings...');
      const embeddingResults = await generatePropertyEmbeddings(
        property,
        {
          marketId: seedResult.insertedIds.marketId!,
          subMarketId: seedResult.insertedIds.subMarketId!,
          communityId: seedResult.insertedIds.communityId!,
          buildingId: seedResult.insertedIds.buildingId,
          suiteIds: seedResult.insertedIds.suiteIds!
        }
      );

      const successful = embeddingResults.filter(r => r.success).length;
      const failed = embeddingResults.filter(r => !r.success).length;

      console.log(`✅ Generated ${successful} embeddings`);
      if (failed > 0) {
        console.log(`⚠️  ${failed} embeddings failed`);
      }
    }

    console.log('\n' + '='.repeat(60));
    console.log('✨ Test complete!');

  } catch (error) {
    console.error('\n❌ Error:', error);
  } finally {
    await crawler.close();
    console.log('🔒 Browser closed');
  }
}

testBrowserCrawler()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
