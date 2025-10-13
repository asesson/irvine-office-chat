/**
 * Generate embeddings for all seeded property data
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';
import OpenAI from 'openai';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'irvine_office_chat',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_HOST?.includes('rds.amazonaws.com') ? {
    rejectUnauthorized: false
  } : false,
});

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function generateEmbeddings() {
  console.log('🧠 Generating Embeddings for Property Data');
  console.log('='.repeat(60));

  const client = await pool.connect();

  try {
    // Clear old embeddings
    console.log('\n🗑️  Clearing old content chunks...');
    await client.query('DELETE FROM content_chunks');
    console.log('   ✅ Old chunks cleared\n');

    // Get all communities with their data
    console.log('📍 Processing communities...');
    const communities = await client.query(`
      SELECT c.id, c.name, c.description, c.amenities, c.address, c.city, c.state,
             sm.name as sub_market_name,
             m.name as market_name
      FROM communities c
      LEFT JOIN sub_markets sm ON sm.id = c.sub_market_id
      LEFT JOIN markets m ON m.id = sm.market_id
    `);

    for (const community of communities.rows) {
      if (community.description) {
        const content = `${community.name} in ${community.sub_market_name}, ${community.market_name}. ${community.description}`;
        const embedding = await createEmbedding(content);

        await client.query(`
          INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
          VALUES ($1, $2, $3, $4, $5::vector)
        `, ['community', community.id, 'description', content, `[${embedding.join(',')}]`]);

        console.log(`   ✅ Community: ${community.name}`);
      }

      if (community.amenities) {
        const amenitiesText = Array.isArray(community.amenities)
          ? community.amenities.join(', ')
          : JSON.parse(community.amenities).join(', ');
        const content = `${community.name} amenities: ${amenitiesText}`;
        const embedding = await createEmbedding(content);

        await client.query(`
          INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
          VALUES ($1, $2, $3, $4, $5::vector)
        `, ['community', community.id, 'amenities', content, `[${embedding.join(',')}]`]);
      }
    }

    // Get all buildings
    console.log('\n🏢 Processing buildings...');
    const buildings = await client.query(`
      SELECT b.id, b.name, b.address, b.total_floors, b.year_built, b.parking_ratio,
             c.name as community_name
      FROM buildings b
      LEFT JOIN communities c ON c.id = b.community_id
    `);

    for (const building of buildings.rows) {
      const content = `${building.name} at ${building.address}. ${building.total_floors ? `${building.total_floors} floors` : ''}. ${building.year_built ? `Built ${building.year_built}` : ''}. ${building.parking_ratio ? `Parking ratio: ${building.parking_ratio}` : ''}`;
      const embedding = await createEmbedding(content);

      await client.query(`
        INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
        VALUES ($1, $2, $3, $4, $5::vector)
      `, ['building', building.id, 'description', content, `[${embedding.join(',')}]`]);

      console.log(`   ✅ Building: ${building.name}`);
    }

    // Get all suites
    console.log('\n📦 Processing suites...');
    const suites = await client.query(`
      SELECT s.id, s.suite_number, s.square_footage, s.floor_number,
             s.workspace_type, s.layout_type, s.is_available, s.rental_rate, s.features,
             b.name as building_name, b.address as building_address,
             c.name as community_name
      FROM suites s
      LEFT JOIN buildings b ON b.id = s.building_id
      LEFT JOIN communities c ON c.id = b.community_id
    `);

    for (const suite of suites.rows) {
      const features = suite.features ? ` Features: ${Array.isArray(suite.features) ? suite.features.join(', ') : JSON.parse(suite.features).join(', ')}` : '';
      const content = `Office space ${suite.suite_number} at ${suite.community_name}. ${suite.square_footage} square feet on floor ${suite.floor_number || 'N/A'}. ${suite.workspace_type || 'Office'} workspace with ${suite.layout_type || 'flexible'} layout. ${suite.is_available ? 'Available now' : 'Not available'}. Located at ${suite.building_address}.${features}`;
      const embedding = await createEmbedding(content);

      await client.query(`
        INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
        VALUES ($1, $2, $3, $4, $5::vector)
      `, ['suite', suite.id, 'description', content, `[${embedding.join(',')}]`]);

      console.log(`   ✅ Suite: ${suite.suite_number} (${suite.square_footage} sq ft)`);
    }

    // Show final counts
    const counts = await client.query('SELECT COUNT(*) FROM content_chunks');
    console.log(`\n✨ Generated ${counts.rows[0].count} embeddings!`);

  } catch (error) {
    console.error('\n❌ Error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function createEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
    dimensions: 1536,
  });
  return response.data[0].embedding;
}

generateEmbeddings()
  .then(() => {
    console.log('\n' + '='.repeat(60));
    console.log('✅ Embedding generation complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
