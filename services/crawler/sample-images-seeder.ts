/**
 * Sample image seeder for properties
 * Adds placeholder images from Unsplash for the seeded properties
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { query } from '@/lib/database/client';

// Unsplash office space images (using specific photo IDs for consistency)
const OFFICE_IMAGES = [
  'https://images.unsplash.com/photo-1497366216548-37526070297c?w=800', // Modern office space
  'https://images.unsplash.com/photo-1497366811353-6870744d04b2?w=800', // Open office layout
  'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=800', // Office interior
  'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=800', // Building exterior
  'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=800', // Conference room
];

const FLOOR_PLAN_IMAGES = [
  'https://images.unsplash.com/photo-1503387762-592deb58ef4e?w=800', // Floor plan 1
  'https://images.unsplash.com/photo-1565623004241-6cf3dc7046c7?w=800', // Floor plan 2
];

interface ImageRecord {
  entityType: 'suite' | 'building' | 'community';
  entityId: number;
  imageType: 'exterior' | 'interior' | 'floor_plan' | 'amenity';
  url: string;
  altText: string;
  displayOrder: number;
}

async function seedImages() {
  console.log('🖼️  Seeding Sample Images');
  console.log('='.repeat(60));

  try {
    // Get all communities
    const communitiesResult = await query('SELECT id, name FROM communities ORDER BY id');
    const communities = communitiesResult.rows;

    console.log(`Found ${communities.length} communities\n`);

    let totalImages = 0;

    for (const community of communities) {
      console.log(`📍 ${community.name}`);

      const images: ImageRecord[] = [];

      // Add community exterior image
      images.push({
        entityType: 'community',
        entityId: community.id,
        imageType: 'exterior',
        url: OFFICE_IMAGES[3], // Building exterior
        altText: `${community.name} exterior`,
        displayOrder: 0,
      });

      // Add community amenity images
      images.push({
        entityType: 'community',
        entityId: community.id,
        imageType: 'amenity',
        url: OFFICE_IMAGES[4], // Conference room
        altText: `${community.name} amenities`,
        displayOrder: 1,
      });

      // Get buildings for this community
      const buildingsResult = await query(
        'SELECT id, name FROM buildings WHERE community_id = $1',
        [community.id]
      );
      const buildings = buildingsResult.rows;

      for (const building of buildings) {
        // Add building exterior
        images.push({
          entityType: 'building',
          entityId: building.id,
          imageType: 'exterior',
          url: OFFICE_IMAGES[3],
          altText: `${building.name} exterior`,
          displayOrder: 0,
        });

        // Get suites for this building
        const suitesResult = await query(
          'SELECT id, suite_number FROM suites WHERE building_id = $1',
          [building.id]
        );
        const suites = suitesResult.rows;

        for (let i = 0; i < suites.length; i++) {
          const suite = suites[i];

          // Add interior image
          images.push({
            entityType: 'suite',
            entityId: suite.id,
            imageType: 'interior',
            url: OFFICE_IMAGES[i % OFFICE_IMAGES.length],
            altText: `Suite ${suite.suite_number} interior`,
            displayOrder: 0,
          });

          // Add floor plan
          images.push({
            entityType: 'suite',
            entityId: suite.id,
            imageType: 'floor_plan',
            url: FLOOR_PLAN_IMAGES[i % FLOOR_PLAN_IMAGES.length],
            altText: `Suite ${suite.suite_number} floor plan`,
            displayOrder: 1,
          });
        }
      }

      // Insert all images for this community
      for (const image of images) {
        await query(
          `INSERT INTO images (
            entity_type,
            entity_id,
            image_type,
            url,
            alt_text,
            display_order
          ) VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            image.entityType,
            image.entityId,
            image.imageType,
            image.url,
            image.altText,
            image.displayOrder,
          ]
        );
        totalImages++;
      }

      console.log(`   ✅ Added ${images.length} images`);
    }

    console.log('\n' + '='.repeat(60));
    console.log('📊 SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total Images: ${totalImages}`);
    console.log('='.repeat(60));
    console.log('\n✨ Image seeding complete!');
  } catch (error) {
    console.error('\n❌ Error seeding images:', error);
    throw error;
  }
}

seedImages()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
