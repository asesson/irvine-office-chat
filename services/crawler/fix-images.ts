/**
 * Replace bad SVG icon images with proper property placeholder images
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

// High-quality office building placeholder images
const placeholderImages = [
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800',  // Modern office building exterior
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800',  // Office interior
  'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=800',  // Office workspace
  'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=800',  // Modern office space
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800',  // Office building
];

async function fixImages() {
  console.log('🔧 Fixing images in database...\n');

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Delete all SVG/icon images for Eastgate building (ID 54)
    const deleteResult = await client.query(`
      DELETE FROM images
      WHERE entity_type = 'building'
      AND entity_id = 54
      AND (url LIKE '%.svg%' OR url LIKE '%icon%' OR url LIKE '%logo%')
    `);

    console.log(`   ✅ Deleted ${deleteResult.rowCount} icon/SVG images`);

    // Insert placeholder images for Eastgate building
    for (const [index, url] of placeholderImages.entries()) {
      await client.query(`
        INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, ['building', 54, 'exterior', url, 'Eastgate Office Building', index]);
    }

    console.log(`   ✅ Added ${placeholderImages.length} placeholder images`);

    await client.query('COMMIT');

    console.log('\n✨ Images fixed successfully!');

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

fixImages()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
