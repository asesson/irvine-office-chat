/**
 * Test script to validate the API crawler
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env.local
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { fetchAllProperties } from './api-crawler';
import { seedProperties } from './database-seeder';
import { EmbeddingsGenerator } from './embeddings-generator';

async function testAPICrawler() {
  console.log('🧪 Testing API Crawler');
  console.log('='.repeat(60));
  console.log('Fetching properties from Irvine Company API\n');

  // Step 1: Fetch properties from API
  console.log('1️⃣  Fetching properties from API...');
  const properties = await fetchAllProperties({
    // Optional filters
    // market: 'orange-county',
    // minSize: 1000,
    // maxSize: 10000
  });

  if (properties.length === 0) {
    console.log('⚠️  No properties found from API');
    console.log('\nThis could mean:');
    console.log('  - The API endpoint structure has changed');
    console.log('  - The API requires authentication');
    console.log('  - Network/CORS issues');
    console.log('\nTrying to fetch raw API response for debugging...\n');

    const { fetchPackages } = await import('./api-crawler');
    try {
      const rawData = await fetchPackages();
      console.log('Raw API Response:');
      console.log(JSON.stringify(rawData, null, 2).substring(0, 1000) + '...');
    } catch (error) {
      console.error('API Error:', error);
    }
    return;
  }

  console.log(`✅ Found ${properties.length} properties\n`);

  // Display first property details
  const firstProperty = properties[0];
  console.log('First Property:');
  console.log('  Community:', firstProperty.community.name);
  console.log('  Market:', firstProperty.market);
  console.log('  SubMarket:', firstProperty.subMarket);
  console.log('  Suites:', firstProperty.suites.length);
  if (firstProperty.building) {
    console.log('  Building:', firstProperty.building.name);
  }
  if (firstProperty.community.amenities && firstProperty.community.amenities.length > 0) {
    console.log('  Amenities:', firstProperty.community.amenities.slice(0, 3).join(', '));
  }

  // Step 2: Seed to database
  console.log('\n2️⃣  Seeding properties to database...');
  const seedResults = await seedProperties(properties);

  const successfulSeeds = seedResults.filter(r => r.success).length;
  const failedSeeds = seedResults.filter(r => !r.success).length;

  console.log(`✅ Seeded ${successfulSeeds} properties`);
  if (failedSeeds > 0) {
    console.log(`❌ Failed to seed ${failedSeeds} properties`);
  }

  // Step 3: Generate embeddings
  console.log('\n3️⃣  Generating embeddings...');
  const embedder = new EmbeddingsGenerator();
  let totalEmbeddings = 0;

  for (const result of seedResults) {
    if (result.success && result.insertedIds && result.property) {
      const embeddingResults = await embedder.generatePropertyEmbeddings(
        result.property,
        {
          marketId: result.insertedIds.marketId!,
          subMarketId: result.insertedIds.subMarketId!,
          communityId: result.insertedIds.communityId!,
          buildingId: result.insertedIds.buildingId,
          suiteIds: result.insertedIds.suiteIds!
        }
      );

      const successful = embeddingResults.filter(r => r.success).length;
      totalEmbeddings += successful;
    }
  }

  console.log(`✅ Generated ${totalEmbeddings} embeddings`);

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SUMMARY');
  console.log('='.repeat(60));
  console.log(`Properties Found: ${properties.length}`);
  console.log(`Properties Seeded: ${successfulSeeds}`);
  console.log(`Total Embeddings: ${totalEmbeddings}`);
  console.log('='.repeat(60) + '\n');
  console.log('✨ Test complete!');
}

testAPICrawler()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Test failed:', error);
    process.exit(1);
  });
