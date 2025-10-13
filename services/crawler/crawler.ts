import axios from 'axios';
import * as cheerio from 'cheerio';
import { extractPropertyData, validatePropertyData, ExtractedProperty } from './data-extractor';

export interface CrawlResult {
  success: boolean;
  url: string;
  data?: ExtractedProperty;
  error?: string;
}

export interface CrawlerConfig {
  baseUrl: string;
  maxRetries: number;
  retryDelay: number;
  userAgent: string;
  timeout: number;
}

const DEFAULT_CONFIG: CrawlerConfig = {
  baseUrl: 'https://www.irvinecompanyoffice.com',
  maxRetries: 3,
  retryDelay: 2000,
  userAgent: 'Mozilla/5.0 (compatible; IrvineOfficeCrawler/1.0)',
  timeout: 30000
};

/**
 * Crawler service to fetch and extract property data from Irvine Company website
 */
export class PropertyCrawler {
  private config: CrawlerConfig;
  private visitedUrls: Set<string>;

  constructor(config: Partial<CrawlerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.visitedUrls = new Set();
  }

  /**
   * Fetch HTML content from a URL with retry logic
   */
  private async fetchUrl(url: string, retries = 0): Promise<string> {
    try {
      const response = await axios.get(url, {
        headers: {
          'User-Agent': this.config.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        },
        timeout: this.config.timeout,
        validateStatus: (status) => status === 200
      });

      return response.data;
    } catch (error) {
      if (retries < this.config.maxRetries) {
        console.log(`Retrying ${url} (attempt ${retries + 1}/${this.config.maxRetries})...`);
        await this.delay(this.config.retryDelay);
        return this.fetchUrl(url, retries + 1);
      }

      if (axios.isAxiosError(error)) {
        throw new Error(`Failed to fetch ${url}: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Delay helper for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Crawl a single property page
   */
  async crawlProperty(url: string): Promise<CrawlResult> {
    if (this.visitedUrls.has(url)) {
      return {
        success: false,
        url,
        error: 'URL already visited'
      };
    }

    this.visitedUrls.add(url);

    try {
      console.log(`Crawling: ${url}`);
      const html = await this.fetchUrl(url);
      const property = extractPropertyData(html, url);

      if (!property) {
        return {
          success: false,
          url,
          error: 'Failed to extract property data'
        };
      }

      if (!validatePropertyData(property)) {
        return {
          success: false,
          url,
          error: 'Invalid property data'
        };
      }

      return {
        success: true,
        url,
        data: property
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`Error crawling ${url}:`, errorMessage);
      return {
        success: false,
        url,
        error: errorMessage
      };
    }
  }

  /**
   * Discover property URLs from location pages
   */
  async discoverPropertyUrls(locationUrl: string): Promise<string[]> {
    try {
      const html = await this.fetchUrl(locationUrl);
      const $ = cheerio.load(html);
      const urls: string[] = [];

      // Look for property links
      $('a[href*="/locations/"]').each((_, el) => {
        const href = $(el).attr('href');
        if (href) {
          const fullUrl = href.startsWith('http')
            ? href
            : `${this.config.baseUrl}${href.startsWith('/') ? '' : '/'}${href}`;

          // Only include .html pages (actual properties, not category pages)
          if (fullUrl.endsWith('.html') && !urls.includes(fullUrl)) {
            urls.push(fullUrl);
          }
        }
      });

      return urls;
    } catch (error) {
      console.error(`Error discovering URLs from ${locationUrl}:`, error);
      return [];
    }
  }

  /**
   * Crawl multiple property pages
   */
  async crawlProperties(urls: string[]): Promise<CrawlResult[]> {
    const results: CrawlResult[] = [];

    for (const url of urls) {
      const result = await this.crawlProperty(url);
      results.push(result);

      // Be respectful with delays between requests
      await this.delay(1000);
    }

    return results;
  }

  /**
   * Crawl all properties from a market or submarket
   */
  async crawlMarket(marketUrl: string): Promise<CrawlResult[]> {
    console.log(`Discovering properties in market: ${marketUrl}`);
    const propertyUrls = await this.discoverPropertyUrls(marketUrl);
    console.log(`Found ${propertyUrls.length} properties`);

    if (propertyUrls.length === 0) {
      return [];
    }

    return this.crawlProperties(propertyUrls);
  }

  /**
   * Get crawl statistics
   */
  getStats(): { visitedCount: number; visitedUrls: string[] } {
    return {
      visitedCount: this.visitedUrls.size,
      visitedUrls: Array.from(this.visitedUrls)
    };
  }

  /**
   * Reset crawler state
   */
  reset(): void {
    this.visitedUrls.clear();
  }
}

/**
 * Convenience function to crawl a single property
 */
export async function crawlProperty(url: string): Promise<CrawlResult> {
  const crawler = new PropertyCrawler();
  return crawler.crawlProperty(url);
}

/**
 * Convenience function to crawl multiple properties
 */
export async function crawlProperties(urls: string[]): Promise<CrawlResult[]> {
  const crawler = new PropertyCrawler();
  return crawler.crawlProperties(urls);
}
