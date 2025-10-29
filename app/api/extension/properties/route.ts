import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/database/client';
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
  });
  return response.data[0].embedding;
}

/**
 * Extension Properties Endpoint
 * POST /api/extension/properties
 *
 * Receives property data from Chrome extension and syncs to database
 */

const VALID_API_KEY = process.env.EXTENSION_API_KEY || 'dev-extension-key-12345';

// Authenticate request
function authenticate(request: NextRequest): boolean {
  const apiKey = request.headers.get('X-API-Key');
  return apiKey === VALID_API_KEY;
}

interface CapturedProperty {
  building: {
    name: string;
    address: string;
    city?: string;
    state?: string;
    zip_code?: string;
    total_floors?: number;
    year_built?: number;
    parking_ratio?: string;
    description?: string;
    amenities?: Record<string, any>;
    slug?: string;
  };
  suites: Array<{
    suite_number: string;
    square_footage: number;
    floor_number?: number;
    workspace_type?: string;
    layout_type?: string;
    is_available: boolean;
    availability_date?: string;
    rental_rate?: string;
    features?: Record<string, any>;
    description?: string;
  }>;
  images: Array<{
    entityType: 'building' | 'suite';
    entityRef: string;
    imageType: 'floor_plan' | 'exterior' | 'interior' | 'amenity' | 'view';
    url: string;
    altText?: string;
    displayOrder?: number;
  }>;
  subMarket?: string;
  community?: string;
  sourceUrl: string;
  capturedAt: string;
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate
    if (!authenticate(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body: CapturedProperty = await request.json();
    const { building, suites, images } = body;

    console.log('[Extension API] Received property:', {
      building: building.name,
      suitesCount: suites.length,
      imagesCount: images.length,
    });

    // Validate required fields
    if (!building.name || !building.address) {
      return NextResponse.json(
        { success: false, error: 'Building name and address are required' },
        { status: 400 }
      );
    }

    // Start transaction
    const client = await query('BEGIN');

    try {
      // 1. Upsert building
      const buildingSlug = building.slug || building.name.toLowerCase().replace(/\s+/g, '-');

      const buildingResult = await query(
        `INSERT INTO buildings (name, address, city, state, zip_code, total_floors, year_built, parking_ratio, description, amenities, slug)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (slug)
         DO UPDATE SET
           name = EXCLUDED.name,
           address = EXCLUDED.address,
           city = EXCLUDED.city,
           state = EXCLUDED.state,
           zip_code = EXCLUDED.zip_code,
           total_floors = EXCLUDED.total_floors,
           year_built = EXCLUDED.year_built,
           parking_ratio = EXCLUDED.parking_ratio,
           description = EXCLUDED.description,
           amenities = EXCLUDED.amenities,
           updated_at = NOW()
         RETURNING id`,
        [
          building.name,
          building.address,
          building.city || null,
          building.state || 'CA',
          building.zip_code || null,
          building.total_floors || null,
          building.year_built || null,
          building.parking_ratio || null,
          building.description || null,
          building.amenities || null,
          buildingSlug,
        ]
      );

      const buildingId = buildingResult.rows[0].id;
      console.log('[Extension API] Building upserted:', buildingId);

      // 2. Upsert suites
      const suiteIds: number[] = [];
      for (const suite of suites) {
        const suiteResult = await query(
          `INSERT INTO suites (building_id, suite_number, square_footage, floor_number, workspace_type, layout_type, is_available, availability_date, rental_rate, features, description)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (building_id, suite_number)
           DO UPDATE SET
             square_footage = EXCLUDED.square_footage,
             floor_number = EXCLUDED.floor_number,
             workspace_type = EXCLUDED.workspace_type,
             layout_type = EXCLUDED.layout_type,
             is_available = EXCLUDED.is_available,
             availability_date = EXCLUDED.availability_date,
             rental_rate = EXCLUDED.rental_rate,
             features = EXCLUDED.features,
             description = EXCLUDED.description,
             updated_at = NOW()
           RETURNING id`,
          [
            buildingId,
            suite.suite_number,
            suite.square_footage,
            suite.floor_number || null,
            suite.workspace_type || 'office',
            suite.layout_type || null,
            suite.is_available,
            suite.availability_date || null,
            suite.rental_rate || null,
            suite.features || null,
            suite.description || null,
          ]
        );
        suiteIds.push(suiteResult.rows[0].id);
      }
      console.log('[Extension API] Suites upserted:', suiteIds.length);

      // 3. Insert images
      const imageIds: number[] = [];
      for (const image of images) {
        // Determine entity_id based on entityRef
        let entityId = buildingId;
        let entityType = 'building';

        if (image.entityType === 'suite' && image.entityRef !== 'unknown') {
          // Find suite ID by suite number
          const suiteIndex = suites.findIndex(s => s.suite_number === image.entityRef);
          if (suiteIndex !== -1) {
            entityId = suiteIds[suiteIndex];
            entityType = 'suite';
          }
        }

        const imageResult = await query(
          `INSERT INTO images (entity_type, entity_id, image_type, url, alt_text, display_order)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (entity_type, entity_id, url)
           DO UPDATE SET
             image_type = EXCLUDED.image_type,
             alt_text = EXCLUDED.alt_text,
             display_order = EXCLUDED.display_order
           RETURNING id`,
          [
            entityType,
            entityId,
            image.imageType,
            image.url,
            image.altText || null,
            image.displayOrder || 0,
          ]
        );
        imageIds.push(imageResult.rows[0].id);
      }
      console.log('[Extension API] Images inserted:', imageIds.length);

      // 4. Generate embeddings
      // Generate building embedding
      const buildingText = `${building.name} located at ${building.address}${building.city ? ` in ${building.city}` : ''}. ${building.description || ''}`;
      const buildingEmbedding = await generateEmbedding(buildingText);

      await query(
        `INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (entity_type, entity_id, content_type)
         DO UPDATE SET
           text_content = EXCLUDED.text_content,
           embedding = EXCLUDED.embedding,
           metadata = EXCLUDED.metadata,
           created_at = NOW()`,
        [
          'building',
          buildingId,
          'description',
          buildingText,
          JSON.stringify(buildingEmbedding),
          JSON.stringify({ source: 'extension', sourceUrl: body.sourceUrl }),
        ]
      );

      // Generate suite embeddings
      for (let i = 0; i < suites.length; i++) {
        const suite = suites[i];
        const suiteId = suiteIds[i];

        const suiteText = `Suite ${suite.suite_number} at ${building.name}. ${suite.square_footage} square feet${suite.floor_number ? ` on floor ${suite.floor_number}` : ''}. ${suite.workspace_type || 'Office'} space. ${suite.is_available ? 'Currently available' : 'Not available'}. ${suite.rental_rate || 'Contact for pricing'}. ${suite.description || ''}`;

        const suiteEmbedding = await generateEmbedding(suiteText);

        await query(
          `INSERT INTO content_chunks (entity_type, entity_id, content_type, text_content, embedding, metadata)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (entity_type, entity_id, content_type)
           DO UPDATE SET
             text_content = EXCLUDED.text_content,
             embedding = EXCLUDED.embedding,
             metadata = EXCLUDED.metadata,
             created_at = NOW()`,
          [
            'suite',
            suiteId,
            'description',
            suiteText,
            JSON.stringify(suiteEmbedding),
            JSON.stringify({
              source: 'extension',
              sourceUrl: body.sourceUrl,
              squareFootage: suite.square_footage,
              isAvailable: suite.is_available,
            }),
          ]
        );
      }
      console.log('[Extension API] Embeddings generated');

      // Commit transaction
      await query('COMMIT');

      return NextResponse.json({
        success: true,
        message: 'Property synced successfully',
        data: {
          buildingId,
          suiteIds,
          imageIds,
          embeddingsGenerated: true,
        },
      });
    } catch (error) {
      // Rollback on error
      await query('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('[Extension API] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to sync property',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
