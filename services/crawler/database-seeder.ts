import { query } from '@/lib/database/client';
import { ExtractedProperty } from './data-extractor';

export interface SeederResult {
  success: boolean;
  property?: ExtractedProperty;
  insertedIds?: {
    marketId?: string;
    subMarketId?: string;
    communityId?: string;
    buildingId?: string;
    suiteIds?: string[];
  };
  error?: string;
}

/**
 * Database seeder to populate tables with crawled property data
 */
export class DatabaseSeeder {
  /**
   * Generate a URL-friendly slug from a name
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /**
   * Find or create a market
   */
  private async findOrCreateMarket(marketName: string): Promise<string> {
    // Try to find existing market
    const existing = await query(
      'SELECT id FROM markets WHERE name = $1',
      [marketName]
    );

    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }

    // Create new market with slug
    const slug = this.generateSlug(marketName);
    const result = await query(
      'INSERT INTO markets (name, slug) VALUES ($1, $2) RETURNING id',
      [marketName, slug]
    );

    return result.rows[0].id;
  }

  /**
   * Find or create a submarket
   */
  private async findOrCreateSubMarket(subMarketName: string, marketId: string): Promise<string> {
    // Try to find existing submarket
    const existing = await query(
      'SELECT id FROM sub_markets WHERE name = $1 AND market_id = $2',
      [subMarketName, marketId]
    );

    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }

    // Create new submarket with slug
    const slug = this.generateSlug(subMarketName);
    const result = await query(
      'INSERT INTO sub_markets (name, slug, market_id) VALUES ($1, $2, $3) RETURNING id',
      [subMarketName, slug, marketId]
    );

    return result.rows[0].id;
  }

  /**
   * Find or create a community
   */
  private async findOrCreateCommunity(
    property: ExtractedProperty,
    subMarketId: string
  ): Promise<string> {
    const { community } = property;

    // Try to find existing community
    const existing = await query(
      'SELECT id FROM communities WHERE name = $1 AND sub_market_id = $2',
      [community.name, subMarketId]
    );

    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }

    // Create new community with slug
    const slug = this.generateSlug(community.name);
    const result = await query(
      `INSERT INTO communities (
        name,
        slug,
        sub_market_id,
        description,
        amenities,
        address,
        city,
        state,
        zip_code,
        latitude,
        longitude
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING id`,
      [
        community.name,
        slug,
        subMarketId,
        community.description || null,
        community.amenities ? JSON.stringify(community.amenities) : null,
        community.location?.address || null,
        community.location?.city || null,
        community.location?.state || 'CA',
        community.location?.zipCode || null,
        community.location?.latitude || null,
        community.location?.longitude || null
      ]
    );

    return result.rows[0].id;
  }

  /**
   * Find or create a building
   */
  private async findOrCreateBuilding(
    property: ExtractedProperty,
    communityId: string
  ): Promise<string | null> {
    if (!property.building) {
      return null;
    }

    const { building } = property;

    // Try to find existing building
    const existing = await query(
      'SELECT id FROM buildings WHERE name = $1 AND community_id = $2',
      [building.name, communityId]
    );

    if (existing.rows.length > 0) {
      return existing.rows[0].id;
    }

    // Create new building with slug (address info is stored in community)
    const slug = this.generateSlug(building.name);
    const result = await query(
      `INSERT INTO buildings (
        name,
        slug,
        community_id,
        total_floors,
        year_built,
        parking_ratio
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id`,
      [
        building.name,
        slug,
        communityId,
        building.totalFloors || null,
        building.yearBuilt || null,
        building.parkingRatio || null
      ]
    );

    return result.rows[0].id;
  }

  /**
   * Insert suites for a building
   */
  private async insertSuites(
    property: ExtractedProperty,
    buildingId: string | null
  ): Promise<string[]> {
    const suiteIds: string[] = [];

    for (const suite of property.suites) {
      // Check if suite already exists
      const existing = await query(
        'SELECT id FROM suites WHERE suite_number = $1 AND building_id = $2',
        [suite.suiteNumber, buildingId]
      );

      let suiteId: string;

      if (existing.rows.length > 0) {
        // Update existing suite
        const result = await query(
          `UPDATE suites SET
            square_footage = $1,
            floor_number = $2,
            is_available = $3,
            rental_rate = $4,
            workspace_type = $5,
            layout_type = $6,
            features = $7
          WHERE id = $8
          RETURNING id`,
          [
            suite.squareFootage,
            suite.floor || null,
            suite.availability ? suite.availability.toLowerCase().includes('available now') : true,
            suite.rentalRate || null,
            suite.workspaceType || null,
            suite.layoutType || null,
            suite.features ? JSON.stringify(suite.features) : null,
            existing.rows[0].id
          ]
        );
        suiteId = result.rows[0].id;
      } else {
        // Insert new suite (suites are linked to building, not directly to community)
        const result = await query(
          `INSERT INTO suites (
            building_id,
            suite_number,
            square_footage,
            floor_number,
            is_available,
            rental_rate,
            workspace_type,
            layout_type,
            features
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          RETURNING id`,
          [
            buildingId,
            suite.suiteNumber,
            suite.squareFootage,
            suite.floor || null,
            suite.availability ? suite.availability.toLowerCase().includes('available now') : true,
            suite.rentalRate || null,
            suite.workspaceType || null,
            suite.layoutType || null,
            suite.features ? JSON.stringify(suite.features) : null
          ]
        );
        suiteId = result.rows[0].id;
      }

      suiteIds.push(suiteId);
    }

    return suiteIds;
  }

  /**
   * Seed a single property into the database
   */
  async seedProperty(property: ExtractedProperty): Promise<SeederResult> {
    try {
      // Start transaction
      await query('BEGIN');

      // Find or create market
      const marketId = await this.findOrCreateMarket(property.market);

      // Find or create submarket
      const subMarketId = await this.findOrCreateSubMarket(property.subMarket, marketId);

      // Find or create community
      const communityId = await this.findOrCreateCommunity(property, subMarketId);

      // Find or create building
      const buildingId = await this.findOrCreateBuilding(property, communityId);

      // Insert suites
      const suiteIds = await this.insertSuites(property, buildingId);

      // Commit transaction
      await query('COMMIT');

      return {
        success: true,
        property,
        insertedIds: {
          marketId,
          subMarketId,
          communityId,
          buildingId: buildingId || undefined,
          suiteIds
        }
      };
    } catch (error) {
      // Rollback on error
      await query('ROLLBACK');

      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error seeding property:', errorMessage);

      return {
        success: false,
        property,
        error: errorMessage
      };
    }
  }

  /**
   * Seed multiple properties
   */
  async seedProperties(properties: ExtractedProperty[]): Promise<SeederResult[]> {
    const results: SeederResult[] = [];

    for (const property of properties) {
      const result = await this.seedProperty(property);
      results.push(result);
    }

    return results;
  }

  /**
   * Get seeding statistics
   */
  static summarizeResults(results: SeederResult[]): {
    total: number;
    successful: number;
    failed: number;
    totalSuites: number;
  } {
    return {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      totalSuites: results
        .filter(r => r.success && r.insertedIds?.suiteIds)
        .reduce((sum, r) => sum + (r.insertedIds?.suiteIds?.length || 0), 0)
    };
  }
}

/**
 * Convenience function to seed a single property
 */
export async function seedProperty(property: ExtractedProperty): Promise<SeederResult> {
  const seeder = new DatabaseSeeder();
  return seeder.seedProperty(property);
}

/**
 * Convenience function to seed multiple properties
 */
export async function seedProperties(properties: ExtractedProperty[]): Promise<SeederResult[]> {
  const seeder = new DatabaseSeeder();
  return seeder.seedProperties(properties);
}
