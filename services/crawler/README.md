# Irvine Company Property Crawler

Complete web crawling system for Irvine Company office properties with semantic search support.

## 📁 Components

### 1. Data Extractor (`data-extractor.ts`)
Extracts property data from HTML using Cheerio.

**Features:**
- Parses community, building, and suite information
- Validates extracted data
- Handles missing optional fields
- 11/11 unit tests passing

**Usage:**
```typescript
import { extractPropertyData, validatePropertyData } from './data-extractor';

const property = extractPropertyData(html, url);
if (validatePropertyData(property)) {
  // Property is valid
}
```

### 2. HTML Crawler (`crawler.ts`)
Fetches HTML from property pages with retry logic.

**Features:**
- Configurable retry logic and rate limiting
- URL discovery from location pages
- Respectful crawling with delays
- Visited URL tracking

**Usage:**
```typescript
import { PropertyCrawler } from './crawler';

const crawler = new PropertyCrawler();
const result = await crawler.crawlProperty(url);
```

### 3. API Crawler (`api-crawler.ts`)
Alternative crawler for API-based data fetching.

**Features:**
- Converts API responses to ExtractedProperty format
- Flexible field mapping
- Batch property fetching

**Usage:**
```typescript
import { fetchAllProperties } from './api-crawler';

const properties = await fetchAllProperties({
  market: 'orange-county',
  minSize: 1000
});
```

### 4. Database Seeder (`database-seeder.ts`)
Populates PostgreSQL database with crawled data.

**Features:**
- Transaction-based inserts
- Find-or-create logic to avoid duplicates
- Hierarchical data insertion (market → submarket → community → building → suites)
- Batch seeding support

**Usage:**
```typescript
import { seedProperty } from './database-seeder';

const result = await seedProperty(property);
console.log('Inserted IDs:', result.insertedIds);
```

### 5. Embeddings Generator (`embeddings-generator.ts`)
Generates OpenAI embeddings for semantic search.

**Features:**
- Creates content chunks (community, building, suite, amenity)
- Generates embeddings using text-embedding-3-small
- Stores embeddings with pgvector
- Rate limiting protection

**Usage:**
```typescript
import { EmbeddingsGenerator } from './embeddings-generator';

const generator = new EmbeddingsGenerator();
const results = await generator.generatePropertyEmbeddings(property, ids);
```

## 🚀 Running the Crawler

### Test Single Property (HTML)
```bash
npx ts-node -P services/crawler/tsconfig.json -r tsconfig-paths/register services/crawler/test-crawler.ts
```

### Test API Crawler
```bash
npx ts-node -P services/crawler/tsconfig.json -r tsconfig-paths/register services/crawler/test-api-crawler.ts
```

### Run Full Crawl
```bash
npx ts-node -P services/crawler/tsconfig.json -r tsconfig-paths/register services/crawler/run-crawler.ts
```

### Run Tests
```bash
npm test
```

## 📊 Database Schema

The crawler populates these tables:

- `markets` - Geographic markets (Orange County, San Diego, etc.)
- `sub_markets` - Submarkets within markets (Irvine, Newport Beach, etc.)
- `communities` - Property communities with amenities
- `buildings` - Individual buildings with specs
- `suites` - Available suites with details
- `content_chunks` - Embedded content for semantic search

## 🔧 Configuration

### Environment Variables
Required in `.env.local`:
```env
OPENAI_API_KEY=sk-...
DB_HOST=...
DB_NAME=...
DB_USER=...
DB_PASSWORD=...
DB_PORT=5432
```

### Crawler Config
```typescript
const crawler = new PropertyCrawler({
  baseUrl: 'https://www.irvinecompanyoffice.com',
  maxRetries: 3,
  retryDelay: 2000,
  timeout: 30000
});
```

## 🎯 Current Status

### ✅ Completed
- Data extraction with Cheerio
- Unit tests (11/11 passing)
- Database seeding logic
- Embeddings generation
- CLI scripts

### ⚠️ Challenges
The Irvine Company website uses a Vue.js SPA that loads data dynamically:
- Property data is not in static HTML
- API endpoint (`https://packageit-api.irvinecompanyoffice.com/packages`) returns 404
- Requires either:
  1. Finding the correct API endpoint and parameters
  2. Using a headless browser (Playwright/Puppeteer) to render JavaScript
  3. Manually providing sample data

## 📝 Next Steps

### Option 1: Find Correct API
Inspect the Vue.js app's network requests to find the actual API endpoint and parameters.

### Option 2: Headless Browser
Use Playwright to render the page and extract data:
```bash
npm install playwright
npx playwright install
```

Then update the crawler to use Playwright instead of axios.

### Option 3: Sample Data
Create sample property data for testing:
```typescript
const sampleProperty: ExtractedProperty = {
  community: {
    name: 'Irvine Spectrum',
    description: 'Modern office space in the heart of Irvine',
    amenities: ['Fitness Center', 'Conference Rooms', 'Café']
  },
  building: {
    name: 'Building A',
    address: '123 Spectrum Center Dr',
    city: 'Irvine',
    state: 'CA',
    zipCode: '92618',
    totalFloors: 10,
    yearBuilt: 2020,
    parkingRatio: 4.0
  },
  suites: [
    {
      suiteNumber: '305',
      squareFootage: 5000,
      floor: 3,
      availability: 'Available Now',
      rentalRate: 3.50
    }
  ],
  market: 'Orange County',
  subMarket: 'Irvine'
};

await seedProperty(sampleProperty);
```

## 🧪 Testing

Run the test suite:
```bash
npm test                    # All tests
npm run test:watch          # Watch mode
npm run test:coverage       # Coverage report
```

Current test coverage:
- Data extractor: 11 tests, 100% passing
- Database seeder: Not yet tested
- Embeddings generator: Not yet tested

## 📚 Architecture

```
User Request
     ↓
HTML/API Crawler
     ↓
Data Extractor
     ↓
Database Seeder → PostgreSQL
     ↓
Embeddings Generator → OpenAI API
     ↓
Content Chunks with Vectors
```

## 🤝 Integration

The crawler integrates with:
- **Next.js App**: Populates database for chat interface
- **OpenAI**: Generates embeddings for semantic search
- **PostgreSQL + pgvector**: Stores data and enables vector search
- **Chat API**: Queries content_chunks for relevant properties

## 📖 Additional Resources

- [Cheerio Documentation](https://cheerio.js.org/)
- [OpenAI Embeddings Guide](https://platform.openai.com/docs/guides/embeddings)
- [pgvector Documentation](https://github.com/pgvector/pgvector)
