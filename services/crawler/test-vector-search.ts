/**
 * Test vector search directly
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { getVectorSearchService } from '../../services/ai/vector-search';

async function testVectorSearch() {
  console.log('🔍 Testing Vector Search Service');
  console.log('='.repeat(60));

  const vectorSearch = getVectorSearchService();

  const testQueries = [
    'Show me office spaces around 10,000 square feet',
    'What\'s available in La Jolla?',
    'I need a large office space over 50,000 sq ft',
    'office space'
  ];

  for (const query of testQueries) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Query: "${query}"`);
    console.log('-'.repeat(60));

    try {
      const results = await vectorSearch.search(query, {
        limit: 5,
        minSimilarity: 0.1, // Lower threshold to see what we get
      });

      console.log(`\n   Found ${results.length} results:`);

      if (results.length === 0) {
        console.log('   ⚠️  No results found!');
      } else {
        results.forEach((result, idx) => {
          console.log(`\n   ${idx + 1}. ${result.entityType} (ID: ${result.entityId})`);
          console.log(`      Similarity: ${result.similarity.toFixed(4)}`);
          console.log(`      Content: ${result.content.substring(0, 100)}...`);

          if (result.entityType === 'suite' && result.data) {
            console.log(`      Suite: ${result.data.suite_number} - ${result.data.square_footage} sq ft`);
          }
        });
      }
    } catch (error: any) {
      console.log(`   ❌ Error: ${error.message}`);
      if (error.stack) {
        console.log(`   Stack: ${error.stack.substring(0, 500)}`);
      }
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('✨ Vector search testing complete!');
}

testVectorSearch()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
