/**
 * Check what images are in the database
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

async function checkImages() {
  const client = await pool.connect();

  try {
    // Check images by entity type
    const images = await client.query(`
      SELECT entity_type, entity_id, image_type, COUNT(*) as count
      FROM images
      GROUP BY entity_type, entity_id, image_type
      ORDER BY entity_type, entity_id
    `);

    console.log('\n🖼️  Images in database:');
    images.rows.forEach(row => {
      console.log(`   ${row.entity_type} ${row.entity_id} (${row.image_type}): ${row.count} images`);
    });

    console.log(`\n   Total: ${images.rows.reduce((sum, row) => sum + parseInt(row.count), 0)} images`);

    // Sample a few images
    const sample = await client.query(`
      SELECT entity_type, entity_id, image_type, LEFT(url, 80) as url_preview
      FROM images
      LIMIT 10
    `);

    console.log('\n📸 Sample images:');
    sample.rows.forEach((img, idx) => {
      console.log(`   ${idx + 1}. ${img.entity_type} ${img.entity_id} (${img.image_type}): ${img.url_preview}...`);
    });

  } finally {
    client.release();
    await pool.end();
  }
}

checkImages()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
