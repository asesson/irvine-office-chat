import OpenAI from 'openai';
import { query } from '@/lib/database/client';
import { ExtractedProperty } from './data-extractor';

let openai: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openai) {
    openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
  }
  return openai;
}

export interface ContentChunk {
  content: string;
  metadata: {
    suiteId?: string;
    buildingId?: string;
    communityId?: string;
    subMarketId?: string;
    marketId?: string;
    type: 'suite' | 'building' | 'community' | 'amenity';
  };
}

export interface EmbeddingResult {
  success: boolean;
  chunkId?: string;
  error?: string;
}

/**
 * Embeddings generator for semantic search
 */
export class EmbeddingsGenerator {
  /**
   * Generate embedding for a text chunk using OpenAI
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    const client = getOpenAI();
    const response = await client.embeddings.create({
      model: 'text-embedding-3-small',
      input: text,
      encoding_format: 'float'
    });

    return response.data[0].embedding;
  }

  /**
   * Create content chunks from property data
   */
  createContentChunks(
    property: ExtractedProperty,
    ids: {
      marketId: string;
      subMarketId: string;
      communityId: string;
      buildingId?: string;
      suiteIds: string[];
    }
  ): ContentChunk[] {
    const chunks: ContentChunk[] = [];

    // Community-level chunk
    const communityContent = [
      `Community: ${property.community.name}`,
      property.community.description || '',
      `Location: ${property.market}, ${property.subMarket}`,
      property.community.amenities?.length
        ? `Amenities: ${property.community.amenities.join(', ')}`
        : ''
    ]
      .filter(Boolean)
      .join('\n');

    chunks.push({
      content: communityContent,
      metadata: {
        communityId: ids.communityId,
        subMarketId: ids.subMarketId,
        marketId: ids.marketId,
        type: 'community'
      }
    });

    // Building-level chunk (if building exists)
    if (property.building && ids.buildingId) {
      const buildingContent = [
        `Building: ${property.building.name}`,
        `Address: ${property.building.address}, ${property.building.city}, ${property.building.state} ${property.building.zipCode}`,
        property.building.totalFloors
          ? `Total Floors: ${property.building.totalFloors}`
          : '',
        property.building.yearBuilt ? `Year Built: ${property.building.yearBuilt}` : '',
        property.building.parkingRatio
          ? `Parking Ratio: ${property.building.parkingRatio} per 1,000 SF`
          : ''
      ]
        .filter(Boolean)
        .join('\n');

      chunks.push({
        content: buildingContent,
        metadata: {
          buildingId: ids.buildingId,
          communityId: ids.communityId,
          subMarketId: ids.subMarketId,
          marketId: ids.marketId,
          type: 'building'
        }
      });
    }

    // Suite-level chunks
    property.suites.forEach((suite, index) => {
      const suiteContent = [
        `Suite ${suite.suiteNumber}`,
        `Size: ${suite.squareFootage.toLocaleString()} square feet`,
        suite.floor ? `Floor: ${suite.floor}` : '',
        suite.availability ? `Availability: ${suite.availability}` : '',
        suite.rentalRate ? `Rate: $${suite.rentalRate}/SF` : '',
        suite.workspaceType ? `Type: ${suite.workspaceType}` : '',
        suite.layoutType ? `Layout: ${suite.layoutType}` : '',
        suite.features?.length ? `Features: ${suite.features.join(', ')}` : '',
        `Located in ${property.community.name}`,
        `${property.market}, ${property.subMarket}`
      ]
        .filter(Boolean)
        .join('\n');

      chunks.push({
        content: suiteContent,
        metadata: {
          suiteId: ids.suiteIds[index],
          buildingId: ids.buildingId,
          communityId: ids.communityId,
          subMarketId: ids.subMarketId,
          marketId: ids.marketId,
          type: 'suite'
        }
      });
    });

    // Amenity-level chunks (if amenities exist)
    if (property.community.amenities && property.community.amenities.length > 0) {
      const amenityContent = [
        `Amenities at ${property.community.name}:`,
        property.community.amenities.join(', '),
        `Location: ${property.market}, ${property.subMarket}`
      ].join('\n');

      chunks.push({
        content: amenityContent,
        metadata: {
          communityId: ids.communityId,
          subMarketId: ids.subMarketId,
          marketId: ids.marketId,
          type: 'amenity'
        }
      });
    }

    return chunks;
  }

  /**
   * Insert content chunk with embedding into database
   */
  async insertContentChunk(chunk: ContentChunk): Promise<EmbeddingResult> {
    try {
      // Generate embedding
      const embedding = await this.generateEmbedding(chunk.content);

      // Determine entity type and ID based on chunk metadata
      let entityType: string;
      let entityId: string;

      if (chunk.metadata.suiteId) {
        entityType = 'suite';
        entityId = chunk.metadata.suiteId;
      } else if (chunk.metadata.buildingId) {
        entityType = 'building';
        entityId = chunk.metadata.buildingId;
      } else if (chunk.metadata.communityId) {
        entityType = 'community';
        entityId = chunk.metadata.communityId;
      } else if (chunk.metadata.subMarketId) {
        entityType = 'sub_market';
        entityId = chunk.metadata.subMarketId;
      } else {
        entityType = 'market';
        entityId = chunk.metadata.marketId!;
      }

      // Insert into database
      const result = await query(
        `INSERT INTO content_chunks (
          entity_type,
          entity_id,
          content_type,
          text_content,
          embedding,
          metadata
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id`,
        [
          entityType,
          parseInt(entityId),
          chunk.metadata.type,
          chunk.content,
          JSON.stringify(embedding),
          JSON.stringify(chunk.metadata)
        ]
      );

      return {
        success: true,
        chunkId: result.rows[0].id
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error inserting content chunk:', errorMessage);

      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Generate and insert embeddings for a property
   */
  async generatePropertyEmbeddings(
    property: ExtractedProperty,
    ids: {
      marketId: string;
      subMarketId: string;
      communityId: string;
      buildingId?: string;
      suiteIds: string[];
    }
  ): Promise<EmbeddingResult[]> {
    const chunks = this.createContentChunks(property, ids);
    const results: EmbeddingResult[] = [];

    for (const chunk of chunks) {
      const result = await this.insertContentChunk(chunk);
      results.push(result);

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return results;
  }

  /**
   * Get embedding statistics
   */
  static summarizeResults(results: EmbeddingResult[]): {
    total: number;
    successful: number;
    failed: number;
  } {
    return {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    };
  }
}

/**
 * Convenience function to generate embeddings for a property
 */
export async function generatePropertyEmbeddings(
  property: ExtractedProperty,
  ids: {
    marketId: string;
    subMarketId: string;
    communityId: string;
    buildingId?: string;
    suiteIds: string[];
  }
): Promise<EmbeddingResult[]> {
  const generator = new EmbeddingsGenerator();
  return generator.generatePropertyEmbeddings(property, ids);
}
