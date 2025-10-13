/**
 * CLI script to run the crawler and seed the database
 *
 * Usage:
 *   ts-node services/crawler/run-crawler.ts [url]
 *
 * Examples:
 *   ts-node services/crawler/run-crawler.ts https://www.irvinecompanyoffice.com/locations/orange-county/irvine.html
 *   ts-node services/crawler/run-crawler.ts (will crawl all markets)
 */

import { PropertyCrawler } from './crawler';
import { DatabaseSeeder } from './database-seeder';
import { EmbeddingsGenerator } from './embeddings-generator';

// Known Irvine Company markets to crawl
const KNOWN_MARKETS = [
  'https://www.irvinecompanyoffice.com/locations/orange-county.html',
  'https://www.irvinecompanyoffice.com/locations/san-diego.html',
  'https://www.irvinecompanyoffice.com/locations/los-angeles.html',
  'https://www.irvinecompanyoffice.com/locations/silicon-valley.html'
];

async function runCrawler(urls?: string[]) {
  console.log('🚀 Starting Irvine Company Office Crawler\n');

  const crawler = new PropertyCrawler();
  const seeder = new DatabaseSeeder();
  const embedder = new EmbeddingsGenerator();

  // Determine which URLs to crawl
  const urlsToCrawl = urls || KNOWN_MARKETS;

  console.log(`📍 Crawling ${urlsToCrawl.length} market(s):\n`);
  urlsToCrawl.forEach((url, i) => console.log(`  ${i + 1}. ${url}`));
  console.log('');

  let totalProperties = 0;
  let totalSuites = 0;
  let totalEmbeddings = 0;
  const startTime = Date.now();

  for (const marketUrl of urlsToCrawl) {
    console.log(`\n📂 Processing market: ${marketUrl}`);

    // Crawl the market
    const crawlResults = await crawler.crawlMarket(marketUrl);

    if (crawlResults.length === 0) {
      console.log('  ⚠️  No properties found in this market');
      continue;
    }

    console.log(`  ✅ Crawled ${crawlResults.length} properties`);

    // Process each crawled property
    for (const result of crawlResults) {
      if (!result.success || !result.data) {
        console.log(`  ❌ Failed to crawl ${result.url}: ${result.error}`);
        continue;
      }

      const property = result.data;
      console.log(`\n  🏢 Processing: ${property.community.name}`);
      console.log(`     📍 ${property.market} - ${property.subMarket}`);
      console.log(`     🏠 ${property.suites.length} suite(s)`);

      // Seed property into database
      const seederResult = await seeder.seedProperty(property);

      if (!seederResult.success) {
        console.log(`     ❌ Failed to seed: ${seederResult.error}`);
        continue;
      }

      console.log(`     ✅ Seeded to database`);
      totalProperties++;
      totalSuites += property.suites.length;

      // Generate embeddings
      if (seederResult.insertedIds) {
        console.log(`     🤖 Generating embeddings...`);
        const embeddingResults = await embedder.generatePropertyEmbeddings(
          property,
          {
            marketId: seederResult.insertedIds.marketId!,
            subMarketId: seederResult.insertedIds.subMarketId!,
            communityId: seederResult.insertedIds.communityId!,
            buildingId: seederResult.insertedIds.buildingId,
            suiteIds: seederResult.insertedIds.suiteIds!
          }
        );

        const embeddingStats = EmbeddingsGenerator.summarizeResults(embeddingResults);
        console.log(`     ✅ Generated ${embeddingStats.successful} embeddings`);
        totalEmbeddings += embeddingStats.successful;

        if (embeddingStats.failed > 0) {
          console.log(`     ⚠️  ${embeddingStats.failed} embeddings failed`);
        }
      }
    }
  }

  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

  // Print summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 CRAWL SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total Properties: ${totalProperties}`);
  console.log(`Total Suites: ${totalSuites}`);
  console.log(`Total Embeddings: ${totalEmbeddings}`);
  console.log(`Time Elapsed: ${elapsedTime}s`);
  console.log('='.repeat(60) + '\n');

  const stats = crawler.getStats();
  console.log(`✅ Crawl complete! Visited ${stats.visitedCount} URLs`);
}

// Run the crawler
const args = process.argv.slice(2);
const customUrls = args.length > 0 ? args : undefined;

runCrawler(customUrls)
  .then(() => {
    console.log('\n✨ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
