/**
 * Sample data seeder for Irvine Company properties
 * Uses realistic data based on Irvine Company's actual properties
 */

import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env.local') });

import { ExtractedProperty } from './data-extractor';
import { seedProperties } from './database-seeder';
import { EmbeddingsGenerator } from './embeddings-generator';

// Sample Irvine Company properties based on their actual locations
const sampleProperties: ExtractedProperty[] = [
  {
    community: {
      name: 'Irvine Spectrum',
      description: 'Premier office space in the heart of Orange County\'s technology corridor. Modern amenities and easy freeway access.',
      amenities: ['Fitness Center', 'Conference Rooms', 'Café', 'Outdoor Terraces', 'Bike Storage', 'EV Charging'],
      location: {
        address: '18100 Von Karman Avenue',
        city: 'Irvine',
        state: 'CA',
        zipCode: '92612'
      }
    },
    building: {
      name: 'Spectrum Towers',
      address: '18100 Von Karman Avenue',
      city: 'Irvine',
      state: 'CA',
      zipCode: '92612',
      totalFloors: 15,
      yearBuilt: 2018,
      parkingRatio: 4.0
    },
    suites: [
      {
        suiteNumber: '1050',
        squareFootage: 5000,
        floor: 10,
        availability: 'Available Now',
        rentalRate: 3.75,
        workspaceType: 'Office',
        layoutType: 'Open Plan'
      },
      {
        suiteNumber: '805',
        squareFootage: 3500,
        floor: 8,
        availability: 'Available Q1 2026',
        rentalRate: 3.65,
        workspaceType: 'Office',
        layoutType: 'Mixed'
      },
      {
        suiteNumber: '1205',
        squareFootage: 8000,
        floor: 12,
        availability: 'Available Now',
        rentalRate: 3.85,
        workspaceType: 'Office',
        layoutType: 'Private Offices',
        features: ['Corner Suite', 'Executive Layout', 'Conference Room']
      }
    ],
    market: 'Orange County',
    subMarket: 'Irvine Spectrum'
  },
  {
    community: {
      name: 'Newport Center',
      description: 'Prestigious office towers with panoramic ocean views. Walking distance to Fashion Island and coastal amenities.',
      amenities: ['Concierge', 'Conference Center', 'Fitness Center', 'Café', 'Valet Parking', 'Ocean Views'],
      location: {
        address: '4675 MacArthur Court',
        city: 'Newport Beach',
        state: 'CA',
        zipCode: '92660'
      }
    },
    building: {
      name: 'Newport Tower',
      address: '4675 MacArthur Court',
      city: 'Newport Beach',
      state: 'CA',
      zipCode: '92660',
      totalFloors: 20,
      yearBuilt: 2015,
      parkingRatio: 4.5
    },
    suites: [
      {
        suiteNumber: '1500',
        squareFootage: 12000,
        floor: 15,
        availability: 'Available Now',
        rentalRate: 4.25,
        workspaceType: 'Office',
        layoutType: 'Full Floor',
        features: ['Ocean Views', 'Executive Suite', 'Private Balcony']
      },
      {
        suiteNumber: '1005',
        squareFootage: 4500,
        floor: 10,
        availability: 'Available Now',
        rentalRate: 4.10,
        workspaceType: 'Office',
        layoutType: 'Open Plan'
      }
    ],
    market: 'Orange County',
    subMarket: 'Newport Beach'
  },
  {
    community: {
      name: 'UCI Research Park',
      description: 'Innovation-focused workspace adjacent to UC Irvine. Perfect for tech companies and research organizations.',
      amenities: ['Research Facilities', 'Conference Rooms', 'Café', 'Outdoor Collaboration Spaces', 'Bike Paths'],
      location: {
        address: '5171 California Avenue',
        city: 'Irvine',
        state: 'CA',
        zipCode: '92617'
      }
    },
    building: {
      name: 'Research Park Building 5',
      address: '5171 California Avenue',
      city: 'Irvine',
      state: 'CA',
      zipCode: '92617',
      totalFloors: 8,
      yearBuilt: 2020,
      parkingRatio: 3.5
    },
    suites: [
      {
        suiteNumber: '400',
        squareFootage: 6000,
        floor: 4,
        availability: 'Available Now',
        rentalRate: 3.50,
        workspaceType: 'Lab/Office',
        layoutType: 'Mixed',
        features: ['Lab Space', 'High Ceilings', 'Loading Dock Access']
      },
      {
        suiteNumber: '650',
        squareFootage: 7500,
        floor: 6,
        availability: 'Available Q2 2026',
        rentalRate: 3.60,
        workspaceType: 'Office',
        layoutType: 'Open Plan'
      }
    ],
    market: 'Orange County',
    subMarket: 'Irvine'
  },
  {
    community: {
      name: 'West Region',
      description: 'Creative workspace in Costa Mesa with modern industrial aesthetic. Great for creative and tech companies.',
      amenities: ['Fitness Studio', 'Rooftop Deck', 'Café', 'Collaboration Spaces', 'Bike Storage'],
      location: {
        address: '695 Town Center Drive',
        city: 'Costa Mesa',
        state: 'CA',
        zipCode: '92626'
      }
    },
    building: {
      name: 'West Region Campus',
      address: '695 Town Center Drive',
      city: 'Costa Mesa',
      state: 'CA',
      zipCode: '92626',
      totalFloors: 6,
      yearBuilt: 2019,
      parkingRatio: 3.8
    },
    suites: [
      {
        suiteNumber: '300',
        squareFootage: 5500,
        floor: 3,
        availability: 'Available Now',
        rentalRate: 3.45,
        workspaceType: 'Creative Office',
        layoutType: 'Open Plan',
        features: ['High Ceilings', 'Polished Concrete', 'Exposed Ductwork']
      },
      {
        suiteNumber: '510',
        squareFootage: 4000,
        floor: 5,
        availability: 'Available Now',
        rentalRate: 3.55,
        workspaceType: 'Office',
        layoutType: 'Mixed'
      }
    ],
    market: 'Orange County',
    subMarket: 'Costa Mesa'
  },
  {
    community: {
      name: 'Airport Area',
      description: 'Convenient office space near John Wayne Airport. Ideal for businesses needing frequent travel access.',
      amenities: ['Conference Center', 'Fitness Center', 'Café', 'Shuttle Service'],
      location: {
        address: '18400 Von Karman Avenue',
        city: 'Irvine',
        state: 'CA',
        zipCode: '92612'
      }
    },
    building: {
      name: 'Airport Plaza',
      address: '18400 Von Karman Avenue',
      city: 'Irvine',
      state: 'CA',
      zipCode: '92612',
      totalFloors: 12,
      yearBuilt: 2016,
      parkingRatio: 4.2
    },
    suites: [
      {
        suiteNumber: '900',
        squareFootage: 10000,
        floor: 9,
        availability: 'Available Q1 2026',
        rentalRate: 3.80,
        workspaceType: 'Office',
        layoutType: 'Full Floor'
      },
      {
        suiteNumber: '605',
        squareFootage: 3000,
        floor: 6,
        availability: 'Available Now',
        rentalRate: 3.70,
        workspaceType: 'Office',
        layoutType: 'Private Offices'
      },
      {
        suiteNumber: '420',
        squareFootage: 2500,
        floor: 4,
        availability: 'Available Now',
        rentalRate: 3.60,
        workspaceType: 'Office',
        layoutType: 'Open Plan'
      }
    ],
    market: 'Orange County',
    subMarket: 'Airport Area'
  }
];

async function seedSampleData() {
  console.log('🌱 Seeding Sample Irvine Company Property Data');
  console.log('='.repeat(60));
  console.log(`📊 Total Properties: ${sampleProperties.length}`);
  console.log(`📊 Total Suites: ${sampleProperties.reduce((sum, p) => sum + p.suites.length, 0)}\n`);

  // Seed properties
  console.log('1️⃣  Seeding properties to database...');
  const seedResults = await seedProperties(sampleProperties);

  const successful = seedResults.filter(r => r.success);
  const failed = seedResults.filter(r => !r.success);

  console.log(`✅ Successfully seeded: ${successful.length} properties`);
  if (failed.length > 0) {
    console.log(`❌ Failed to seed: ${failed.length} properties`);
    failed.forEach(r => {
      console.log(`   - ${r.property?.community.name}: ${r.error}`);
    });
  }

  // Generate embeddings
  console.log('\n2️⃣  Generating embeddings...');
  const embedder = new EmbeddingsGenerator();
  let totalEmbeddings = 0;
  let failedEmbeddings = 0;

  for (const result of successful) {
    if (result.insertedIds && result.property) {
      console.log(`   Processing: ${result.property.community.name}...`);

      const embeddingResults = await embedder.generatePropertyEmbeddings(
        result.property,
        {
          marketId: result.insertedIds.marketId!,
          subMarketId: result.insertedIds.subMarketId!,
          communityId: result.insertedIds.communityId!,
          buildingId: result.insertedIds.buildingId,
          suiteIds: result.insertedIds.suiteIds!
        }
      );

      const successCount = embeddingResults.filter(r => r.success).length;
      const failCount = embeddingResults.filter(r => !r.success).length;

      totalEmbeddings += successCount;
      failedEmbeddings += failCount;

      console.log(`     ✅ ${successCount} embeddings created`);
    }
  }

  console.log(`\n✅ Total embeddings generated: ${totalEmbeddings}`);
  if (failedEmbeddings > 0) {
    console.log(`⚠️  Failed embeddings: ${failedEmbeddings}`);
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 SEEDING SUMMARY');
  console.log('='.repeat(60));
  console.log(`Properties Seeded: ${successful.length}/${sampleProperties.length}`);
  console.log(`Total Suites: ${successful.reduce((sum, r) => sum + (r.insertedIds?.suiteIds?.length || 0), 0)}`);
  console.log(`Total Embeddings: ${totalEmbeddings}`);
  console.log('='.repeat(60));
  console.log('\n✨ Sample data seeding complete!');
  console.log('💬 Your chat interface now has real property data to search!\n');
}

seedSampleData()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Error seeding data:', error);
    process.exit(1);
  });
