import { query } from '@/lib/database/client';
import { getEmbeddingsService } from './embeddings';

/**
 * Vector Search Service
 * Performs semantic search using pgvector and OpenAI embeddings
 */
export class VectorSearchService {
  private embeddingsService = getEmbeddingsService();

  /**
   * Semantic search across all property content
   */
  async search(
    queryText: string,
    options: {
      limit?: number;
      minSimilarity?: number;
      filters?: {
        city?: string;
        marketId?: number;
        subMarketId?: number;
        communityId?: number;
        workspaceType?: string;
        layoutType?: string;
        minSquareFeet?: number;
        maxSquareFeet?: number;
        isAvailable?: boolean;
      };
    } = {}
  ) {
    const {
      limit = 10,
      minSimilarity = 0.3,
      filters = {},
    } = options;

    // Generate embedding for search query
    const queryEmbedding = await this.embeddingsService.generateEmbedding(queryText);

    // Build WHERE clause for filters
    const whereClauses: string[] = ['1 = 1']; // Always true base condition
    const params: any[] = [JSON.stringify(queryEmbedding), limit];
    let paramIndex = 3;

    if (filters.city) {
      whereClauses.push(`com.city = $${paramIndex}`);
      params.push(filters.city);
      paramIndex++;
    }

    if (filters.marketId) {
      whereClauses.push(`m.id = $${paramIndex}`);
      params.push(filters.marketId);
      paramIndex++;
    }

    if (filters.subMarketId) {
      whereClauses.push(`sm.id = $${paramIndex}`);
      params.push(filters.subMarketId);
      paramIndex++;
    }

    if (filters.communityId) {
      whereClauses.push(`com.id = $${paramIndex}`);
      params.push(filters.communityId);
      paramIndex++;
    }

    if (filters.workspaceType) {
      whereClauses.push(`s.workspace_type = $${paramIndex}`);
      params.push(filters.workspaceType);
      paramIndex++;
    }

    if (filters.layoutType) {
      whereClauses.push(`s.layout_type = $${paramIndex}`);
      params.push(filters.layoutType);
      paramIndex++;
    }

    if (filters.minSquareFeet) {
      whereClauses.push(`s.square_footage >= $${paramIndex}`);
      params.push(filters.minSquareFeet);
      paramIndex++;
    }

    if (filters.maxSquareFeet) {
      whereClauses.push(`s.square_footage <= $${paramIndex}`);
      params.push(filters.maxSquareFeet);
      paramIndex++;
    }

    if (filters.isAvailable !== undefined) {
      whereClauses.push(`s.is_available = $${paramIndex}`);
      params.push(filters.isAvailable);
      paramIndex++;
    }

    const whereClause = whereClauses.join(' AND ');

    // Perform vector search
    const results = await query(
      `
      WITH search_results AS (
        SELECT
          cc.id as content_id,
          cc.entity_type,
          cc.entity_id,
          cc.text_content as content,
          cc.embedding,
          1 - (cc.embedding <=> $1::vector) as similarity,
          CASE
            WHEN cc.entity_type = 'suite' THEN s.id
            WHEN cc.entity_type = 'building' THEN b.id
            WHEN cc.entity_type = 'community' THEN com.id
            WHEN cc.entity_type = 'sub_market' THEN sm.id
            WHEN cc.entity_type = 'market' THEN m.id
          END as related_id
        FROM content_chunks cc
        LEFT JOIN suites s ON cc.entity_type = 'suite' AND cc.entity_id = s.id
        LEFT JOIN buildings b ON (cc.entity_type = 'building' AND cc.entity_id = b.id) OR (cc.entity_type = 'suite' AND s.building_id = b.id)
        LEFT JOIN communities com ON (cc.entity_type = 'community' AND cc.entity_id = com.id) OR (cc.entity_type = 'building' AND b.community_id = com.id)
        LEFT JOIN sub_markets sm ON (cc.entity_type = 'sub_market' AND cc.entity_id = sm.id) OR (cc.entity_type = 'community' AND com.sub_market_id = sm.id)
        LEFT JOIN markets m ON (cc.entity_type = 'market' AND cc.entity_id = m.id) OR (cc.entity_type = 'sub_market' AND sm.market_id = m.id)
        WHERE ${whereClause}
        AND cc.embedding IS NOT NULL
        ORDER BY cc.embedding <=> $1::vector
        LIMIT $2
      )
      SELECT
        sr.content_id,
        sr.entity_type,
        sr.entity_id,
        sr.content,
        sr.similarity,
        CASE sr.entity_type
          WHEN 'suite' THEN json_build_object(
            'id', s.id,
            'suite_number', s.suite_number,
            'square_footage', s.square_footage,
            'floor_number', s.floor_number,
            'is_available', s.is_available,
            'availability_date', s.availability_date,
            'rental_rate', s.rental_rate,
            'workspace_type', s.workspace_type,
            'layout_type', s.layout_type,
            'building', json_build_object(
              'id', b.id,
              'name', b.name,
              'address', b.address
            ),
            'images', COALESCE((
              SELECT json_agg(json_build_object(
                'id', img.id,
                'image_type', img.image_type,
                'url', img.url,
                'alt_text', img.alt_text
              ) ORDER BY img.display_order)
              FROM images img
              WHERE img.entity_type = 'suite' AND img.entity_id = s.id
            ), (
              SELECT json_agg(json_build_object(
                'id', img.id,
                'image_type', img.image_type,
                'url', img.url,
                'alt_text', img.alt_text
              ) ORDER BY img.display_order)
              FROM images img
              WHERE img.entity_type = 'building' AND img.entity_id = s.building_id
              LIMIT 5
            ), '[]'::json)
          )
          WHEN 'building' THEN json_build_object(
            'id', b.id,
            'name', b.name,
            'address', b.address,
            'total_floors', b.total_floors,
            'year_built', b.year_built,
            'parking_ratio', b.parking_ratio
          )
          WHEN 'community' THEN json_build_object(
            'id', com.id,
            'name', com.name,
            'description', com.description
          )
          WHEN 'sub_market' THEN json_build_object(
            'id', sm.id,
            'name', sm.name,
            'description', sm.description
          )
          WHEN 'market' THEN json_build_object(
            'id', m.id,
            'name', m.name,
            'description', m.description
          )
        END as entity_data
      FROM search_results sr
      LEFT JOIN suites s ON sr.entity_type = 'suite' AND sr.entity_id = s.id
      LEFT JOIN buildings b ON (sr.entity_type = 'building' AND sr.entity_id = b.id) OR (sr.entity_type = 'suite' AND s.building_id = b.id)
      LEFT JOIN communities com ON sr.entity_type = 'community' AND sr.entity_id = com.id
      LEFT JOIN sub_markets sm ON sr.entity_type = 'sub_market' AND sr.entity_id = sm.id
      LEFT JOIN markets m ON sr.entity_type = 'market' AND sr.entity_id = m.id
      WHERE sr.similarity >= ${minSimilarity}
      ORDER BY sr.similarity DESC
      `,
      params
    );

    return results.rows.map(row => ({
      contentId: row.content_id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      content: row.content,
      similarity: parseFloat(row.similarity),
      data: row.entity_data,
    }));
  }

  /**
   * Find similar properties based on a property ID
   */
  async findSimilar(
    entityType: 'suite' | 'building' | 'community',
    entityId: number,
    limit: number = 5
  ) {
    // Get the embedding for the source entity
    const sourceResult = await query(
      `SELECT embedding FROM content_chunks
       WHERE entity_type = $1 AND entity_id = $2
       LIMIT 1`,
      [entityType, entityId]
    );

    if (sourceResult.rows.length === 0) {
      return [];
    }

    const sourceEmbedding = sourceResult.rows[0].embedding;

    // Find similar items
    const results = await query(
      `
      SELECT
        cc.id as content_id,
        cc.entity_type,
        cc.entity_id,
        cc.text_content,
        1 - (cc.embedding <=> $1::vector) as similarity,
        CASE cc.entity_type
          WHEN 'suite' THEN json_build_object(
            'id', s.id,
            'suite_number', s.suite_number,
            'square_footage', s.square_footage,
            'building', json_build_object('name', b.name, 'address', b.address)
          )
          WHEN 'building' THEN json_build_object(
            'id', b.id,
            'name', b.name,
            'address', b.address
          )
        END as entity_data
      FROM content_chunks cc
      LEFT JOIN suites s ON cc.entity_type = 'suite' AND cc.entity_id = s.id
      LEFT JOIN buildings b ON (cc.entity_type = 'building' AND cc.entity_id = b.id) OR s.building_id = b.id
      WHERE cc.entity_type = $2
      AND cc.entity_id != $3
      AND cc.embedding IS NOT NULL
      ORDER BY cc.embedding <=> $1::vector
      LIMIT $4
      `,
      [JSON.stringify(sourceEmbedding), entityType, entityId, limit]
    );

    return results.rows.map(row => ({
      contentId: row.content_id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      content: row.content,
      similarity: parseFloat(row.similarity),
      data: row.entity_data,
    }));
  }

  /**
   * Hybrid search combining vector similarity with keyword matching
   */
  async hybridSearch(
    queryText: string,
    options: {
      limit?: number;
      minSimilarity?: number;
      keywordWeight?: number; // 0-1, higher = more weight on keywords
      filters?: any;
    } = {}
  ) {
    const {
      limit = 10,
      minSimilarity = 0.6,
      keywordWeight = 0.3,
      filters = {},
    } = options;

    // Generate embedding for semantic search
    const queryEmbedding = await this.embeddingsService.generateEmbedding(queryText);

    // Extract keywords for keyword search
    const keywords = queryText
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 3);

    const keywordPattern = keywords.join(' | '); // Postgres full-text search syntax

    const results = await query(
      `
      SELECT
        cc.id as content_id,
        cc.entity_type,
        cc.entity_id,
        cc.text_content,
        (1 - (cc.embedding <=> $1::vector)) * (1 - $3) as vector_score,
        ts_rank(to_tsvector('english', cc.text_content), to_tsquery('english', $4)) * $3 as keyword_score,
        ((1 - (cc.embedding <=> $1::vector)) * (1 - $3) + ts_rank(to_tsvector('english', cc.text_content), to_tsquery('english', $4)) * $3) as combined_score
      FROM content_chunks cc
      WHERE cc.embedding IS NOT NULL
      AND (
        (1 - (cc.embedding <=> $1::vector)) >= $5
        OR to_tsvector('english', cc.text_content) @@ to_tsquery('english', $4)
      )
      ORDER BY combined_score DESC
      LIMIT $2
      `,
      [JSON.stringify(queryEmbedding), limit, keywordWeight, keywordPattern, minSimilarity]
    );

    return results.rows.map(row => ({
      contentId: row.content_id,
      entityType: row.entity_type,
      entityId: row.entity_id,
      content: row.content,
      vectorScore: parseFloat(row.vector_score),
      keywordScore: parseFloat(row.keyword_score),
      combinedScore: parseFloat(row.combined_score),
    }));
  }
}

// Singleton instance
let vectorSearchService: VectorSearchService | null = null;

export function getVectorSearchService(): VectorSearchService {
  if (!vectorSearchService) {
    vectorSearchService = new VectorSearchService();
  }
  return vectorSearchService;
}
