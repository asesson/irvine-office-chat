/**
 * Re-seed database with correct Eastgate building data
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import { Pool } from 'pg';
import { chromium } from 'playwright';
import OpenAI from 'openai';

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

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function reseedEastgate() {
  console.log('🔄 Re-seeding database with Eastgate data');
  console.log('='.repeat(60));

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Clear old data
    console.log('\n🗑️  Clearing old data...');
    await client.query('TRUNCATE markets CASCADE');
    console.log('   ✅ Old data cleared');

    // 2. Crawl Eastgate
    console.log('\n🌐 Crawling Eastgate building...');
    const buildingData = await crawlEastgate();
    console.log(`   ✅ Found ${buildingData.suites.length} suites`);

    // 3. Insert market hierarchy
    const marketResult = await client.query(`
      INSERT INTO markets (name, slug)
      VALUES ($1, $2)
      RETURNING id
    `, ['San Diego', 'san-diego']);
    const marketId = marketResult.rows[0].id;

    const subMarketResult = await client.query(`
      INSERT INTO sub_markets (market_id, name, slug)
      VALUES ($1, $2, $3)
      RETURNING id
    `, [marketId, 'La Jolla UTC', 'la-jolla-utc']);
    const subMarketId = subMarketResult.rows[0].id;

    const communityResult = await client.query(`
      INSERT INTO communities (sub_market_id, name, slug, address, city, state, zip_code)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id
    `, [subMarketId, 'Eastgate', 'eastgate', '4755-4875 Eastgate Mall', 'San Diego', 'CA', '92121']);
    const communityId = communityResult.rows[0].id;

    // 4. Insert building
    const buildingResult = await client.query(`
      INSERT INTO buildings (community_id, name, slug, address)
      VALUES ($1, $2, $3, $4)
      RETURNING id
    `, [communityId, buildingData.building.name || 'Eastgate', 'eastgate', buildingData.building.address]);
    const buildingId = buildingResult.rows[0].id;

    console.log(`\n   ✅ Created hierarchy: Market → Sub-Market → Community → Building`);

    // 5. Insert building images
    for (const [index, image] of buildingData.images.slice(0, 10).entries()) {
      await client.query(`
        INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
        VALUES ($1, $2, $3, $4, $5, $6)
      `, ['building', buildingId, image.type, image.url, image.alt, index]);
    }
    console.log(`   🖼️  Inserted 10 building images`);

    // 6. Insert suites (deduplicate by suite number)
    const uniqueSuites = new Map();
    for (const suite of buildingData.suites) {
      if (!uniqueSuites.has(suite.suiteNumber)) {
        uniqueSuites.set(suite.suiteNumber, suite);
      }
    }

    console.log(`\n📦 Inserting ${uniqueSuites.size} suites (${buildingData.suites.length} found, deduplicated)...`);
    for (const suite of uniqueSuites.values()) {
      await client.query(`
        INSERT INTO suites (
          building_id, suite_number, square_footage, floor_number,
          is_available, workspace_type, layout_type, source_url
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        buildingId,
        suite.suiteNumber,
        suite.squareFootage,
        suite.floor || null,
        suite.availability === 'Available' || suite.availability === 'Unknown',
        'office',
        'open',
        'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc/eastgate.html'
      ]);
    }
    console.log(`   ✅ Inserted ${uniqueSuites.size} suites`);

    // 7. Generate embeddings
    console.log(`\n🧠 Generating embeddings...`);

    // Building embedding
    const buildingText = `${buildingData.building.name || 'Eastgate'} at ${buildingData.building.address}. Office building in La Jolla UTC, San Diego.`;
    const buildingEmbedding = await createEmbedding(buildingText);
    await client.query(`
      INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
      VALUES ($1, $2, $3, $4, $5::vector)
    `, ['building', buildingId, 'description', buildingText, `[${buildingEmbedding.join(',')}]`]);

    // Suite embeddings
    const suiteResults = await client.query(`
      SELECT id, suite_number, square_footage
      FROM suites
      WHERE building_id = $1
    `, [buildingId]);

    for (const suite of suiteResults.rows) {
      const suiteText = `Office Suite ${suite.suite_number} at Eastgate in La Jolla UTC, San Diego. ${suite.square_footage} square feet. Open layout office space. Available now. Located at 4755-4875 Eastgate Mall, San Diego, CA 92121.`;
      const suiteEmbedding = await createEmbedding(suiteText);

      await client.query(`
        INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding)
        VALUES ($1, $2, $3, $4, $5::vector)
      `, ['suite', suite.id, 'description', suiteText, `[${suiteEmbedding.join(',')}]`]);
    }

    console.log(`   ✅ Generated ${suiteResults.rows.length + 1} embeddings`);

    await client.query('COMMIT');

    console.log('\n' + '='.repeat(60));
    console.log('✨ Database re-seeded successfully!');

    // Show summary
    const stats = await client.query(`
      SELECT
        (SELECT COUNT(*) FROM suites) as suites,
        (SELECT COUNT(*) FROM images) as images,
        (SELECT COUNT(*) FROM content_chunks) as chunks
    `);

    console.log(`\n📊 Database Summary:`);
    console.log(`   Suites: ${stats.rows[0].suites}`);
    console.log(`   Images: ${stats.rows[0].images}`);
    console.log(`   Embeddings: ${stats.rows[0].chunks}`);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

async function crawlEastgate() {
  const buildingUrl = 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc/eastgate.html';
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();

  try {
    console.log('   Navigating to page...');
    await page.goto(buildingUrl, { waitUntil: 'networkidle' });
    console.log('   Waiting 20 seconds for Vue.js to render...');
    await page.waitForTimeout(20000);

    const buildingInfo = await page.evaluate(() => {
      const address = document.querySelector('[class*="address"], .location')?.textContent?.trim();
      return { name: 'Eastgate', address: address || '4755-4875 Eastgate Mall, San Diego, CA 92121' };
    });

    const suites = await page.evaluate(() => {
      const suiteData: Array<{ suiteNumber: string; squareFootage: number; floor?: string; availability?: string }> = [];

      // Look for availability table rows
      const rows = document.querySelectorAll('table tr, [class*="availability"] [class*="row"], [class*="suite-row"]');

      rows.forEach(row => {
        const text = row.textContent || '';

        // Try to extract suite number - look for "Suite XXX" or "#XXX" patterns
        const suiteMatch = text.match(/(?:Suite|Space|#)\s*([A-Z0-9-]+)/i) ||
                          text.match(/\b([0-9]{3,4}[A-Z]?)\b/); // Match 3-4 digit numbers possibly followed by letter

        // Extract square footage
        const sfMatch = text.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

        if (suiteMatch && sfMatch) {
          suiteData.push({
            suiteNumber: suiteMatch[1],
            squareFootage: parseInt(sfMatch[1].replace(/,/g, '')),
            availability: text.toLowerCase().includes('available') ? 'Available' : 'Unknown'
          });
        }
      });

      // If no suites found in tables, try alternative selectors
      if (suiteData.length === 0) {
        const allText = document.body.textContent || '';
        const lines = allText.split('\n');

        lines.forEach(line => {
          const suiteMatch = line.match(/(?:Suite|Space)\s*([A-Z0-9-]+)/i);
          const sfMatch = line.match(/(\d{1,3}(?:,\d{3})*)\s*(?:sq\.?\s*ft\.?|SF)/i);

          if (suiteMatch && sfMatch) {
            suiteData.push({
              suiteNumber: suiteMatch[1],
              squareFootage: parseInt(sfMatch[1].replace(/,/g, '')),
              availability: line.toLowerCase().includes('available') ? 'Available' : 'Unknown'
            });
          }
        });
      }

      return suiteData;
    });

    const images = await page.evaluate(() => {
      const imgs: Array<{ url: string; alt: string; type: string }> = [];
      const imgElements = document.querySelectorAll('img');

      imgElements.forEach((img: HTMLImageElement) => {
        const src = img.src;

        // Filter out SVG icons, logos, and UI elements
        const isSvg = src.includes('.svg') || src.includes('svg-lib');
        const isLogo = src.includes('logo') || src.includes('icon');
        const isUIElement = src.includes('search-icon') || src.includes('packageit');

        // Only include actual property photos (JPG/PNG with reasonable dimensions)
        if (src &&
            !src.includes('data:image') &&
            !isSvg &&
            !isLogo &&
            !isUIElement &&
            img.naturalWidth > 200 &&
            img.naturalHeight > 200) {
          imgs.push({
            url: src,
            alt: img.alt || '',
            type: 'exterior'
          });
        }
      });

      return imgs;
    });

    return { building: buildingInfo, suites, images };

  } finally {
    await browser.close();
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

reseedEastgate()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
