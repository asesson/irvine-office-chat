/**
 * Test chat API with real property queries
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

async function testChatAPI() {
  console.log('💬 Testing Chat API with Real Property Data');
  console.log('='.repeat(60));

  const testQueries = [
    'Show me office spaces around 10,000 square feet',
    'What\'s available in La Jolla?',
    'I need a large office space over 50,000 sq ft',
    'Tell me about properties in San Diego'
  ];

  const baseUrl = 'http://localhost:3001';

  for (const query of testQueries) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Query: "${query}"`);
    console.log('-'.repeat(60));

    try {
      const response = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: query,
          stream: true
        })
      });

      if (!response.ok) {
        console.log(`❌ HTTP Error: ${response.status} ${response.statusText}`);
        const errorText = await response.text();
        console.log(`Error details: ${errorText.substring(0, 200)}`);
        continue;
      }

      // Stream the response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullResponse = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  fullResponse += parsed.content;
                }
              } catch (e) {
                // Skip invalid JSON
              }
            }
          }
        }
      }

      console.log('\n📝 Response:');
      console.log(fullResponse.substring(0, 500) + (fullResponse.length > 500 ? '...' : ''));
      console.log(`\n📊 Response length: ${fullResponse.length} characters`);

    } catch (error: any) {
      console.log(`❌ Error: ${error.message}`);
    }
  }

  console.log(`\n${'='.repeat(60)}`);
  console.log('✨ Chat API testing complete!');
}

testChatAPI()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
