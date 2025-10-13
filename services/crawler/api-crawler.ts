import axios from 'axios';
import { ExtractedProperty, ExtractedSuite, ExtractedBuilding, ExtractedCommunity } from './data-extractor';

const API_BASE_URL = 'https://packageit-api.irvinecompanyoffice.com';

interface APIPackage {
  id: string;
  suites: APISuite[];
  building?: APIBuilding;
  community?: APICommunity;
  market?: string;
  subMarket?: string;
}

interface APISuite {
  suiteNumber?: string;
  squareFootage?: number;
  floor?: number;
  availability?: string;
  rentalRate?: number;
  workspaceType?: string;
  layoutType?: string;
  features?: string[];
  [key: string]: any;
}

interface APIBuilding {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  totalFloors?: number;
  yearBuilt?: number;
  parkingRatio?: number;
  [key: string]: any;
}

interface APICommunity {
  name?: string;
  description?: string;
  amenities?: string[];
  location?: {
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  };
  [key: string]: any;
}

/**
 * Fetch packages from Irvine Company API
 */
export async function fetchPackages(params?: {
  market?: string;
  subMarket?: string;
  minSize?: number;
  maxSize?: number;
}): Promise<any> {
  try {
    const response = await axios.get(`${API_BASE_URL}/packages`, {
      params: params || {},
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; IrvineOfficeCrawler/1.0)',
        'Accept': 'application/json'
      },
      timeout: 30000
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('API Error:', error.response?.status, error.response?.data);
      throw new Error(`Failed to fetch packages: ${error.message}`);
    }
    throw error;
  }
}

/**
 * Convert API response to ExtractedProperty format
 */
export function convertAPIToExtractedProperty(apiData: any): ExtractedProperty | null {
  try {
    // Extract market and submarket
    const market = apiData.market || apiData.region || 'Orange County';
    const subMarket = apiData.subMarket || apiData.subregion || apiData.city || 'Irvine';

    // Extract community
    const community: ExtractedCommunity = {
      name: apiData.communityName || apiData.propertyName || apiData.buildingName || 'Unknown Community',
      description: apiData.description || apiData.communityDescription,
      amenities: apiData.amenities || apiData.features || [],
      location: {
        address: apiData.address || apiData.streetAddress,
        city: apiData.city,
        state: apiData.state || 'CA',
        zipCode: apiData.zipCode || apiData.zip,
        latitude: apiData.latitude || apiData.lat,
        longitude: apiData.longitude || apiData.lng
      }
    };

    // Extract building
    let building: ExtractedBuilding | undefined;
    if (apiData.buildingName || apiData.building) {
      const buildingData = apiData.building || apiData;
      building = {
        name: buildingData.buildingName || buildingData.name || community.name,
        address: buildingData.address || apiData.address || '',
        city: buildingData.city || apiData.city || '',
        state: buildingData.state || apiData.state || 'CA',
        zipCode: buildingData.zipCode || buildingData.zip || apiData.zipCode || '',
        totalFloors: buildingData.totalFloors || buildingData.floors,
        yearBuilt: buildingData.yearBuilt || buildingData.built,
        parkingRatio: buildingData.parkingRatio || buildingData.parking
      };
    }

    // Extract suites
    const suites: ExtractedSuite[] = [];

    if (apiData.suites && Array.isArray(apiData.suites)) {
      apiData.suites.forEach((suite: any) => {
        suites.push({
          suiteNumber: suite.suiteNumber || suite.suite || suite.number || suite.id?.toString() || 'N/A',
          squareFootage: parseInt(suite.squareFootage || suite.size || suite.sf || '0'),
          floor: suite.floor ? parseInt(suite.floor.toString()) : undefined,
          availability: suite.availability || suite.status || suite.availableDate,
          rentalRate: suite.rentalRate || suite.rate || suite.price ? parseFloat(suite.rentalRate || suite.rate || suite.price) : undefined,
          workspaceType: suite.workspaceType || suite.type || suite.category,
          layoutType: suite.layoutType || suite.layout,
          features: suite.features || suite.amenities || []
        });
      });
    } else if (apiData.squareFootage || apiData.size || apiData.sf) {
      // Single suite data
      suites.push({
        suiteNumber: apiData.suiteNumber || apiData.suite || apiData.id?.toString() || 'N/A',
        squareFootage: parseInt(apiData.squareFootage || apiData.size || apiData.sf || '0'),
        floor: apiData.floor ? parseInt(apiData.floor.toString()) : undefined,
        availability: apiData.availability || apiData.status || apiData.availableDate,
        rentalRate: apiData.rentalRate || apiData.rate || apiData.price ? parseFloat(apiData.rentalRate || apiData.rate || apiData.price) : undefined,
        workspaceType: apiData.workspaceType || apiData.type || apiData.category,
        layoutType: apiData.layoutType || apiData.layout,
        features: apiData.features || apiData.amenities || []
      });
    }

    return {
      community,
      building,
      suites: suites.filter(s => s.squareFootage > 0),
      market: market.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
      subMarket: subMarket.split(' ').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    };
  } catch (error) {
    console.error('Error converting API data:', error);
    return null;
  }
}

/**
 * Fetch and convert all packages
 */
export async function fetchAllProperties(params?: {
  market?: string;
  subMarket?: string;
  minSize?: number;
  maxSize?: number;
}): Promise<ExtractedProperty[]> {
  try {
    const apiData = await fetchPackages(params);
    const properties: ExtractedProperty[] = [];

    // Handle different response formats
    const packages = Array.isArray(apiData) ? apiData :
                     apiData.packages ? apiData.packages :
                     apiData.data ? apiData.data :
                     [apiData];

    for (const pkg of packages) {
      const property = convertAPIToExtractedProperty(pkg);
      if (property && property.suites.length > 0) {
        properties.push(property);
      }
    }

    return properties;
  } catch (error) {
    console.error('Error fetching properties:', error);
    return [];
  }
}
