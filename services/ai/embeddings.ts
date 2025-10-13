import OpenAI from 'openai';

/**
 * OpenAI Embeddings Service
 * Generates vector embeddings for text using OpenAI's text-embedding-3-small model
 */
export class EmbeddingsService {
  private client: OpenAI;
  private model: string = 'text-embedding-3-small';
  private dimensions: number = 1536; // Match database vector dimensions

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      throw new Error('OPENAI_API_KEY environment variable is not set');
    }

    this.client = new OpenAI({
      apiKey,
    });
  }

  /**
   * Generate embedding for a single text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      // Clean and truncate text if needed (max 8191 tokens)
      const cleanText = this.cleanText(text);

      const response = await this.client.embeddings.create({
        model: this.model,
        input: cleanText,
        dimensions: this.dimensions,
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('Error generating embedding:', error);
      throw error;
    }
  }

  /**
   * Generate embeddings for multiple texts in batch
   * OpenAI allows up to 2048 inputs per request
   */
  async generateEmbeddings(texts: string[]): Promise<number[][]> {
    try {
      const cleanTexts = texts.map(text => this.cleanText(text));

      // Process in batches of 100 to stay well under the limit
      const batchSize = 100;
      const embeddings: number[][] = [];

      for (let i = 0; i < cleanTexts.length; i += batchSize) {
        const batch = cleanTexts.slice(i, i + batchSize);

        const response = await this.client.embeddings.create({
          model: this.model,
          input: batch,
          dimensions: this.dimensions,
        });

        embeddings.push(...response.data.map(d => d.embedding));
      }

      return embeddings;
    } catch (error) {
      console.error('Error generating embeddings:', error);
      throw error;
    }
  }

  /**
   * Generate embedding for property content
   * Combines multiple fields into a single searchable text
   */
  async generatePropertyEmbedding(data: {
    name?: string;
    description?: string;
    features?: string[];
    amenities?: string[];
    address?: string;
    city?: string;
    workspaceType?: string;
    layoutType?: string;
  }): Promise<number[]> {
    const parts: string[] = [];

    if (data.name) parts.push(data.name);
    if (data.description) parts.push(data.description);
    if (data.address) parts.push(data.address);
    if (data.city) parts.push(data.city);
    if (data.workspaceType) parts.push(`Workspace type: ${data.workspaceType}`);
    if (data.layoutType) parts.push(`Layout: ${data.layoutType}`);
    if (data.features && data.features.length > 0) {
      parts.push(`Features: ${data.features.join(', ')}`);
    }
    if (data.amenities && data.amenities.length > 0) {
      parts.push(`Amenities: ${data.amenities.join(', ')}`);
    }

    const text = parts.join('. ');
    return this.generateEmbedding(text);
  }

  /**
   * Generate embedding for suite content
   */
  async generateSuiteEmbedding(data: {
    suiteNumber?: string;
    description?: string;
    squareFeet?: number;
    floorNumber?: number;
    features?: string[];
    workspaceType?: string;
    layoutType?: string;
    leaseType?: string;
    buildingName?: string;
  }): Promise<number[]> {
    const parts: string[] = [];

    if (data.buildingName) parts.push(data.buildingName);
    if (data.suiteNumber) parts.push(`Suite ${data.suiteNumber}`);
    if (data.description) parts.push(data.description);
    if (data.squareFeet) parts.push(`${data.squareFeet} square feet`);
    if (data.floorNumber) parts.push(`Floor ${data.floorNumber}`);
    if (data.workspaceType) parts.push(`${data.workspaceType} space`);
    if (data.layoutType) parts.push(`${data.layoutType} layout`);
    if (data.leaseType) parts.push(`${data.leaseType} lease`);
    if (data.features && data.features.length > 0) {
      parts.push(`Features: ${data.features.join(', ')}`);
    }

    const text = parts.join('. ');
    return this.generateEmbedding(text);
  }

  /**
   * Clean text for embedding generation
   * - Remove extra whitespace
   * - Remove special characters
   * - Truncate to reasonable length
   */
  private cleanText(text: string): string {
    return text
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/[^\w\s.,!?-]/g, '') // Remove special chars
      .trim()
      .substring(0, 8000); // Truncate (well under 8191 token limit)
  }

  /**
   * Calculate cosine similarity between two embeddings
   * Used for testing and validation
   */
  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Embeddings must have the same dimensions');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

// Singleton instance
let embeddingsService: EmbeddingsService | null = null;

export function getEmbeddingsService(): EmbeddingsService {
  if (!embeddingsService) {
    embeddingsService = new EmbeddingsService();
  }
  return embeddingsService;
}
