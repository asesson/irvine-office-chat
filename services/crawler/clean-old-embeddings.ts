/**
 * Clean up old embeddings that reference deleted suites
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

async function cleanOldEmbeddings() {
  console.log('🧹 Cleaning up old embeddings...\n');

  const client = await pool.connect();

  try {
    // Delete embeddings for suites that no longer exist
    const result = await client.query(`
      DELETE FROM content_chunks
      WHERE entity_type = 'suite'
      AND entity_id NOT IN (SELECT id FROM suites)
    `);

    console.log(`   ✅ Deleted ${result.rowCount} embeddings for deleted suites`);

    // Delete embeddings for buildings that no longer exist
    const buildingResult = await client.query(`
      DELETE FROM content_chunks
      WHERE entity_type = 'building'
      AND entity_id NOT IN (SELECT id FROM buildings)
    `);

    console.log(`   ✅ Deleted ${buildingResult.rowCount} embeddings for deleted buildings`);

    // Delete embeddings for communities that no longer exist
    const communityResult = await client.query(`
      DELETE FROM content_chunks
      WHERE entity_type = 'community'
      AND entity_id NOT IN (SELECT id FROM communities)
    `);

    console.log(`   ✅ Deleted ${communityResult.rowCount} embeddings for deleted communities`);

    // Show what's left
    const remaining = await client.query(`
      SELECT COUNT(*) FROM content_chunks
    `);

    console.log(`\n   📊 Remaining embeddings: ${remaining.rows[0].count}`);

  } finally {
    client.release();
    await pool.end();
  }
}

cleanOldEmbeddings()
  .then(() => {
    console.log('\n✨ Cleanup complete!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Error:', error);
    process.exit(1);
  });
