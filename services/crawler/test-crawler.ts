/**
 * Test script to validate the crawler with a single property
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env.local
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { crawlProperty } from './crawler';
import { seedProperty } from './database-seeder';
import { generatePropertyEmbeddings } from './embeddings-generator';

async function testCrawler() {
  // Test with a known Irvine Company property URL
  const testUrl = 'https://www.irvinecompanyoffice.com/locations/orange-county/irvine.html';

  console.log('🧪 Testing Crawler');
  console.log('='.repeat(60));
  console.log(`URL: ${testUrl}\n`);

  // Step 1: Crawl the property
  console.log('1️⃣  Crawling property...');
  const crawlResult = await crawlProperty(testUrl);

  if (!crawlResult.success || !crawlResult.data) {
    console.error('❌ Crawl failed:', crawlResult.error);
    return;
  }

  console.log('✅ Crawl successful!\n');
  console.log('Extracted Data:');
  console.log('  Community:', crawlResult.data.community.name);
  console.log('  Market:', crawlResult.data.market);
  console.log('  SubMarket:', crawlResult.data.subMarket);
  console.log('  Suites:', crawlResult.data.suites.length);
  console.log('  Description:', crawlResult.data.community.description?.substring(0, 100) + '...');
  if (crawlResult.data.community.amenities) {
    console.log('  Amenities:', crawlResult.data.community.amenities.slice(0, 3).join(', '));
  }

  // Step 2: Seed to database
  console.log('\n2️⃣  Seeding to database...');
  const seedResult = await seedProperty(crawlResult.data);

  if (!seedResult.success) {
    console.error('❌ Seeding failed:', seedResult.error);
    return;
  }

  console.log('✅ Seeding successful!\n');
  console.log('Inserted IDs:');
  console.log('  Market ID:', seedResult.insertedIds?.marketId);
  console.log('  SubMarket ID:', seedResult.insertedIds?.subMarketId);
  console.log('  Community ID:', seedResult.insertedIds?.communityId);
  console.log('  Building ID:', seedResult.insertedIds?.buildingId);
  console.log('  Suite IDs:', seedResult.insertedIds?.suiteIds?.length);

  // Step 3: Generate embeddings
  if (seedResult.insertedIds) {
    console.log('\n3️⃣  Generating embeddings...');
    const embeddingResults = await generatePropertyEmbeddings(
      crawlResult.data,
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
}

testCrawler()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  });
