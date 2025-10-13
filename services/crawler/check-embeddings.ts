/**
 * Check what content and embeddings exist in the database
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';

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

async function checkEmbeddings() {
  console.log('🔍 Checking Database Content and Embeddings');
  console.log('='.repeat(60));

  const client = await pool.connect();

  try {
    // Check content chunks
    console.log('\n📊 Content Chunks:');
    const chunks = await client.query(`
      SELECT entity_type, content_type, LEFT(text_content, 100) as preview,
             (embedding IS NOT NULL) as has_embedding
      FROM content_chunks
      LIMIT 10
    `);

    if (chunks.rows.length === 0) {
      console.log('   ⚠️  No content chunks found!');
    } else {
      chunks.rows.forEach((row, idx) => {
        console.log(`\n   ${idx + 1}. ${row.entity_type} - ${row.content_type}`);
        console.log(`      Preview: ${row.preview}...`);
        console.log(`      Has embedding: ${row.has_embedding}`);
      });
    }

    // Check suites
    console.log('\n\n🏢 Suites:');
    const suites = await client.query(`
      SELECT s.id, s.suite_number, s.square_footage, b.name as building_name
      FROM suites s
      LEFT JOIN buildings b ON b.id = s.building_id
      LIMIT 5
    `);

    if (suites.rows.length === 0) {
      console.log('   ⚠️  No suites found!');
    } else {
      suites.rows.forEach((row, idx) => {
        console.log(`   ${idx + 1}. Suite ${row.suite_number} at ${row.building_name} (${row.square_footage} sq ft)`);
      });
    }

    // Check total counts
    console.log('\n\n📈 Total Counts:');
    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM content_chunks) as chunks,
        (SELECT COUNT(*) FROM suites) as suites,
        (SELECT COUNT(*) FROM buildings) as buildings,
        (SELECT COUNT(*) FROM communities) as communities,
        (SELECT COUNT(*) FROM images) as images
    `);

    console.log(`   Content Chunks: ${counts.rows[0].chunks}`);
    console.log(`   Suites: ${counts.rows[0].suites}`);
    console.log(`   Buildings: ${counts.rows[0].buildings}`);
    console.log(`   Communities: ${counts.rows[0].communities}`);
    console.log(`   Images: ${counts.rows[0].images}`);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    client.release();
    await pool.end();
  }
}

checkEmbeddings();
