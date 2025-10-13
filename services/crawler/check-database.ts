/**
 * Check what's actually in the database
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_HOST?.includes('rds.amazonaws.com') ? {
    rejectUnauthorized: false
  } : false,
});

async function checkDatabase() {
  const client = await pool.connect();

  try {
    // Check suites
    const suites = await client.query(`
      SELECT s.id, s.suite_number, s.square_footage, s.workspace_type, b.name as building_name
      FROM suites s
      JOIN buildings b ON s.building_id = b.id
      ORDER BY s.id
    `);

    console.log('\n📦 Suites in database:');
    suites.rows.forEach(suite => {
      console.log(`   ID ${suite.id}: Suite ${suite.suite_number} - ${suite.square_footage} sq ft - ${suite.building_name} (${suite.workspace_type})`);
    });

    console.log(`\n   Total: ${suites.rows.length} suites`);

    // Check embeddings
    const embeddings = await client.query(`
      SELECT cc.id, cc.entity_type, cc.entity_id, LEFT(cc.text_content, 100) as content_preview
      FROM content_chunks cc
      ORDER BY cc.id
    `);

    console.log('\n🧠 Embeddings in database:');
    embeddings.rows.forEach(emb => {
      console.log(`   ID ${emb.id}: ${emb.entity_type} ${emb.entity_id} - ${emb.content_preview}...`);
    });

    console.log(`\n   Total: ${embeddings.rows.length} embeddings`);

  } finally {
    client.release();
    await pool.end();
  }
}

checkDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
