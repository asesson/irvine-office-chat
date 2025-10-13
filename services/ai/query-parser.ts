/**
 * Query Parser Service
 * Extracts structured filters from natural language queries
 * Handles synonym matching and query normalization
 */

export interface ParsedQuery {
  originalQuery: string;
  normalizedQuery: string;
  filters: {
    minSquareFeet?: number;
    maxSquareFeet?: number;
    city?: string;
    workspaceType?: string;
    layoutType?: string;
    isAvailable?: boolean;
  };
  extractedTerms: {
    squareFeet?: string[];
    locations?: string[];
    workspaceTypes?: string[];
    timing?: string[];
  };
}

export class QueryParserService {
  // Location synonyms and variations
  // Note: UTC refers to the sub-market, but we map it to the city for filtering
  private locationMap: { [key: string]: string } = {
    'utc': 'La Jolla',
    'university town center': 'La Jolla',
    'la jolla': 'La Jolla',
    'irvine spectrum': 'Irvine',
    'spectrum': 'Irvine',
    'irvine': 'Irvine',
    'costa mesa': 'Costa Mesa',
    'newport': 'Newport Beach',
    'newport beach': 'Newport Beach',
  };

  // Square footage patterns and synonyms
  private sfPatterns = [
    // "5-6k SF" pattern
    /(\d+)[\s-]*(?:to|-)[\s-]*(\d+)k?\s*(?:sf|sq\.?\s*ft\.?|square\s*feet?)/i,
    // "5000 square feet" pattern
    /(\d+[\s,]*\d*)\s*(?:sf|sq\.?\s*ft\.?|square\s*feet?)/i,
    // "5k-6k" pattern
    /(\d+)k?[\s-]*(?:to|-)[\s-]*(\d+)k/i,
    // Shorthand "5k" pattern
    /(\d+)k\s*(?:sf)?/i,
  ];

  // Workspace type synonyms (must match database lowercase values)
  private workspaceTypeMap: { [key: string]: string } = {
    'office': 'office',
    'offices': 'office',
    'lab': 'lab',
    'labs': 'lab',
    'laboratory': 'lab',
    'coworking': 'coworking',
    'co-working': 'coworking',
    'shared': 'coworking',
    'flex': 'flex',
    'flexible': 'flex',
    'creative': 'creative',
    'executive': 'executive',
    'suite': 'executive',
  };

  // Availability timing keywords
  private availabilityKeywords = [
    'immediate',
    'now',
    'asap',
    'move-in ready',
    'move in ready',
    'ready to move',
    'available now',
    'today',
  ];

  /**
   * Parse a natural language query into structured filters
   */
  parse(query: string): ParsedQuery {
    const lowerQuery = query.toLowerCase();
    const result: ParsedQuery = {
      originalQuery: query,
      normalizedQuery: this.normalizeQuery(query),
      filters: {},
      extractedTerms: {},
    };

    // Extract square footage
    const sfRange = this.extractSquareFeet(lowerQuery);
    if (sfRange) {
      result.filters.minSquareFeet = sfRange.min;
      result.filters.maxSquareFeet = sfRange.max;
      result.extractedTerms.squareFeet = [
        sfRange.original,
        `${sfRange.min}-${sfRange.max} sq ft`,
        `${Math.round(sfRange.min / 1000)}k-${Math.round(sfRange.max / 1000)}k SF`,
      ];
    }

    // Extract locations
    const locations = this.extractLocations(lowerQuery);
    if (locations.length > 0) {
      result.filters.city = locations[0]; // Use first location for now
      result.extractedTerms.locations = locations;
    }

    // Extract workspace type
    const workspaceType = this.extractWorkspaceType(lowerQuery);
    if (workspaceType) {
      result.filters.workspaceType = workspaceType;
      result.extractedTerms.workspaceTypes = [workspaceType];
    }

    // Extract availability timing
    const hasImmediateNeed = this.extractAvailability(lowerQuery);
    if (hasImmediateNeed) {
      result.filters.isAvailable = true;
      result.extractedTerms.timing = ['available now', 'move-in ready'];
    }

    return result;
  }

  /**
   * Normalize query for better embedding matching
   * Converts casual language to standard terminology
   */
  private normalizeQuery(query: string): string {
    let normalized = query;

    // Replace abbreviations and casual terms
    normalized = normalized.replace(/\b(\d+)k\b/gi, (match, num) => `${parseInt(num) * 1000} square feet`);
    normalized = normalized.replace(/\bsf\b/gi, 'square feet');
    normalized = normalized.replace(/\bsq\.?\s*ft\.?\b/gi, 'square feet');

    // Normalize location names
    Object.entries(this.locationMap).forEach(([abbrev, full]) => {
      const regex = new RegExp(`\\b${abbrev}\\b`, 'gi');
      normalized = normalized.replace(regex, full);
    });

    // Normalize workspace types
    Object.entries(this.workspaceTypeMap).forEach(([casual, formal]) => {
      const regex = new RegExp(`\\b${casual}\\b`, 'gi');
      normalized = normalized.replace(regex, formal);
    });

    // Normalize availability phrases
    this.availabilityKeywords.forEach(keyword => {
      const regex = new RegExp(keyword, 'gi');
      normalized = normalized.replace(regex, 'available now');
    });

    return normalized;
  }

  /**
   * Extract square footage range from query
   */
  private extractSquareFeet(query: string): { min: number; max: number; original: string } | null {
    // Try range patterns first (e.g., "5-6k", "5000-6000")
    for (const pattern of this.sfPatterns) {
      const match = query.match(pattern);
      if (match) {
        if (match[2]) {
          // Range found
          let min = parseInt(match[1].replace(/,/g, ''));
          let max = parseInt(match[2].replace(/,/g, ''));

          // Handle 'k' notation
          if (query.includes('k') || query.includes('K')) {
            if (min < 100) min *= 1000;
            if (max < 100) max *= 1000;
          }

          return { min, max, original: match[0] };
        } else {
          // Single value found
          let value = parseInt(match[1].replace(/,/g, ''));

          // Handle 'k' notation
          if (query.includes('k') || query.includes('K')) {
            if (value < 100) value *= 1000;
          }

          // Create range ±20%
          const min = Math.floor(value * 0.8);
          const max = Math.ceil(value * 1.2);

          return { min, max, original: match[0] };
        }
      }
    }

    return null;
  }

  /**
   * Extract location mentions from query
   */
  private extractLocations(query: string): string[] {
    const locations: string[] = [];

    Object.entries(this.locationMap).forEach(([key, value]) => {
      const regex = new RegExp(`\\b${key}\\b`, 'i');
      if (regex.test(query)) {
        if (!locations.includes(value)) {
          locations.push(value);
        }
      }
    });

    return locations;
  }

  /**
   * Extract workspace type from query
   */
  private extractWorkspaceType(query: string): string | null {
    for (const [casual, formal] of Object.entries(this.workspaceTypeMap)) {
      const regex = new RegExp(`\\b${casual}\\b`, 'i');
      if (regex.test(query)) {
        return formal;
      }
    }
    return null;
  }

  /**
   * Check if query indicates immediate availability need
   */
  private extractAvailability(query: string): boolean {
    return this.availabilityKeywords.some(keyword => {
      const regex = new RegExp(keyword, 'i');
      return regex.test(query);
    });
  }

  /**
   * Generate expanded query variations for better embedding matching
   */
  generateQueryVariations(parsedQuery: ParsedQuery): string[] {
    const variations: string[] = [
      parsedQuery.normalizedQuery,
      parsedQuery.originalQuery,
    ];

    // Add variation with extracted terms
    const terms: string[] = [];

    if (parsedQuery.extractedTerms.squareFeet) {
      terms.push(...parsedQuery.extractedTerms.squareFeet);
    }

    if (parsedQuery.extractedTerms.locations) {
      terms.push(...parsedQuery.extractedTerms.locations);
    }

    if (parsedQuery.extractedTerms.workspaceTypes) {
      terms.push(...parsedQuery.extractedTerms.workspaceTypes);
    }

    if (parsedQuery.extractedTerms.timing) {
      terms.push(...parsedQuery.extractedTerms.timing);
    }

    if (terms.length > 0) {
      variations.push(terms.join(' '));
      variations.push(`${terms.join(', ')} office space`);
    }

    return [...new Set(variations)]; // Remove duplicates
  }
}

// Singleton instance
let queryParserService: QueryParserService | null = null;

export function getQueryParserService(): QueryParserService {
  if (!queryParserService) {
    queryParserService = new QueryParserService();
  }
  return queryParserService;
}
