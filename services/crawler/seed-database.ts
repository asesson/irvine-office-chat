/**
 * Seed database with crawled property data
 * Takes crawled data and inserts it into PostgreSQL with proper relationships
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { BrowserCrawler } from './browser-crawler';
import type { ExtractedProperty } from './data-extractor';

// Database connection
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

interface SeedOptions {
  truncate?: boolean; // Clear existing data before seeding
  generateEmbeddings?: boolean; // Generate vector embeddings (requires OpenAI API)
}

async function seedDatabase(urls: string[], options: SeedOptions = {}) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    if (options.truncate) {
      console.log('🗑️  Truncating existing data...');
      await client.query('TRUNCATE markets CASCADE');
      console.log('✅ Data cleared\n');
    }

    console.log('🌐 Starting crawl and seed process...');
    console.log('='.repeat(60));

    const crawler = new BrowserCrawler();
    await crawler.init();

    for (const url of urls) {
      console.log(`\n📍 Processing: ${url}`);
      console.log('-'.repeat(60));

      const property = await crawler.crawlProperty(url);

      if (!property) {
        console.log('❌ Failed to extract property data');
        continue;
      }

      console.log(`✅ Extracted: ${property.community.name}`);

      // 1. Insert or get market
      const marketResult = await client.query(`
        INSERT INTO markets (name, slug)
        VALUES ($1, $2)
        ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
      `, [property.market, slugify(property.market)]);

      const marketId = marketResult.rows[0].id;
      console.log(`   📊 Market: ${property.market} (ID: ${marketId})`);

      // 2. Insert or get sub-market
      const subMarketResult = await client.query(`
        INSERT INTO sub_markets (market_id, name, slug)
        VALUES ($1, $2, $3)
        ON CONFLICT (market_id, slug) DO UPDATE SET name = EXCLUDED.name
        RETURNING id
      `, [marketId, property.subMarket, slugify(property.subMarket)]);

      const subMarketId = subMarketResult.rows[0].id;
      console.log(`   📍 Sub-Market: ${property.subMarket} (ID: ${subMarketId})`);

      // 3. Insert or get community
      const communityResult = await client.query(`
        INSERT INTO communities (
          sub_market_id, name, slug, description,
          address, city, state, zip_code, amenities
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (sub_market_id, slug) DO UPDATE SET
          description = EXCLUDED.description,
          amenities = EXCLUDED.amenities
        RETURNING id
      `, [
        subMarketId,
        property.community.name,
        slugify(property.community.name),
        property.community.description || null,
        property.community.location?.address || null,
        property.community.location?.city || null,
        property.community.location?.state || 'CA',
        property.community.location?.zipCode || null,
        property.community.amenities ? JSON.stringify(property.community.amenities) : null
      ]);

      const communityId = communityResult.rows[0].id;
      console.log(`   🏘️  Community: ${property.community.name} (ID: ${communityId})`);

      // 4. Insert community images
      if (property.images && property.images.length > 0) {
        for (const [index, image] of property.images.entries()) {
          await client.query(`
            INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
            VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT DO NOTHING
          `, ['community', communityId, image.type || 'exterior', image.url, image.alt, index]);
        }
        console.log(`   🖼️  Inserted ${property.images.length} community images`);
      }

      // 5. Insert building if available
      let buildingId: number | null = null;
      if (property.building) {
        const buildingResult = await client.query(`
          INSERT INTO buildings (
            community_id, name, slug, address,
            total_floors, year_built, parking_ratio
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7)
          ON CONFLICT (community_id, slug) DO UPDATE SET
            address = EXCLUDED.address
          RETURNING id
        `, [
          communityId,
          property.building.name,
          slugify(property.building.name),
          property.building.address || null,
          property.building.totalFloors || null,
          property.building.yearBuilt || null,
          property.building.parkingRatio || null
        ]);

        buildingId = buildingResult.rows[0].id;
        console.log(`   🏢 Building: ${property.building.name} (ID: ${buildingId})`);

        // Insert building images
        if (property.building.images && property.building.images.length > 0) {
          for (const [index, image] of property.building.images.entries()) {
            await client.query(`
              INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
              VALUES ($1, $2, $3, $4, $5, $6)
              ON CONFLICT DO NOTHING
            `, ['building', buildingId, image.type || 'exterior', image.url, image.alt, index]);
          }
          console.log(`   🖼️  Inserted ${property.building.images.length} building images`);
        }
      }

      // 6. Insert suites
      let suiteCount = 0;
      for (const suite of property.suites) {
        // Use community's default building if no specific building
        const targetBuildingId = buildingId || await getOrCreateDefaultBuilding(client, communityId, property.community.name);

        const suiteResult = await client.query(`
          INSERT INTO suites (
            building_id, suite_number, square_footage,
            floor_number, workspace_type, layout_type,
            is_available, rental_rate, features, source_url
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT (building_id, suite_number) DO UPDATE SET
            square_footage = EXCLUDED.square_footage,
            is_available = EXCLUDED.is_available
          RETURNING id
        `, [
          targetBuildingId,
          suite.suiteNumber,
          suite.squareFootage,
          suite.floor || null,
          suite.workspaceType || null,
          suite.layoutType || null,
          suite.availability === 'Available',
          suite.rentalRate || null,
          suite.features ? JSON.stringify(suite.features) : null,
          url
        ]);

        const suiteId = suiteResult.rows[0].id;
        suiteCount++;

        // Insert suite images
        if (suite.images && suite.images.length > 0) {
          for (const [index, image] of suite.images.entries()) {
            await client.query(`
              INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
              VALUES ($1, $2, $3, $4, $5, $6)
              ON CONFLICT DO NOTHING
            `, ['suite', suiteId, image.type || 'exterior', image.url, image.alt, index]);
          }
        }
      }

      console.log(`   ✅ Inserted ${suiteCount} suites`);

      // 7. Create content chunks for semantic search (if embeddings enabled)
      if (options.generateEmbeddings) {
        console.log(`   🧠 Generating embeddings...`);
        await generateContentChunks(client, communityId, property);
      }
    }

    await crawler.close();

    await client.query('COMMIT');
    console.log('\n' + '='.repeat(60));
    console.log('✨ Database seeding completed successfully!');

    // Display summary
    const stats = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM markets) as markets,
        (SELECT COUNT(*) FROM sub_markets) as sub_markets,
        (SELECT COUNT(*) FROM communities) as communities,
        (SELECT COUNT(*) FROM buildings) as buildings,
        (SELECT COUNT(*) FROM suites) as suites,
        (SELECT COUNT(*) FROM images) as images
    `);

    console.log('\n📊 Database Summary:');
    console.log(`   Markets: ${stats.rows[0].markets}`);
    console.log(`   Sub-Markets: ${stats.rows[0].sub_markets}`);
    console.log(`   Communities: ${stats.rows[0].communities}`);
    console.log(`   Buildings: ${stats.rows[0].buildings}`);
    console.log(`   Suites: ${stats.rows[0].suites}`);
    console.log(`   Images: ${stats.rows[0].images}`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error seeding database:', error);
    throw error;
  } finally {
    client.release();
  }
}

async function getOrCreateDefaultBuilding(client: any, communityId: number, communityName: string): Promise<number> {
  const result = await client.query(`
    INSERT INTO buildings (community_id, name, slug)
    VALUES ($1, $2, $3)
    ON CONFLICT (community_id, slug) DO UPDATE SET name = EXCLUDED.name
    RETURNING id
  `, [communityId, `${communityName} - Main Building`, slugify(`${communityName}-main`)]);

  return result.rows[0].id;
}

async function generateContentChunks(client: any, communityId: number, property: ExtractedProperty) {
  // This would generate embeddings using OpenAI API
  // For now, we'll create placeholder content chunks without embeddings

  if (property.community.description) {
    await client.query(`
      INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content)
      VALUES ($1, $2, $3, $4)
    `, ['community', communityId, 'description', property.community.description]);
  }

  if (property.community.amenities && property.community.amenities.length > 0) {
    const amenitiesText = property.community.amenities.join(', ');
    await client.query(`
      INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content)
      VALUES ($1, $2, $3, $4)
    `, ['community', communityId, 'amenities', amenitiesText]);
  }
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Main execution
async function main() {
  const testUrls = [
    'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html'
  ];

  try {
    await seedDatabase(testUrls, {
      truncate: true, // Clear existing data
      generateEmbeddings: false // Set to true once OpenAI is configured
    });
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
