import * as cheerio from 'cheerio';

export interface ExtractedImage {
  url: string;
  alt: string;
  type?: 'exterior' | 'interior' | 'floorplan' | 'amenity' | 'other';
}

export interface ExtractedSuite {
  suiteNumber: string;
  squareFootage: number;
  floor?: number;
  availability?: string;
  rentalRate?: number;
  workspaceType?: string;
  layoutType?: string;
  features?: string[];
  images?: ExtractedImage[];
}

export interface ExtractedBuilding {
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  totalFloors?: number;
  yearBuilt?: number;
  parkingRatio?: number;
  images?: ExtractedImage[];
}

export interface ExtractedCommunity {
  name: string;
  description?: string;
  amenities?: string[];
  location?: {
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    latitude?: number;
    longitude?: number;
  };
  images?: ExtractedImage[];
}

export interface ExtractedProperty {
  community: ExtractedCommunity;
  building?: ExtractedBuilding;
  suites: ExtractedSuite[];
  market: string;
  subMarket: string;
  images?: ExtractedImage[];
}

/**
 * Extract property data from Irvine Company property page HTML
 */
export function extractPropertyData(html: string, url: string): ExtractedProperty | null {
  const $ = cheerio.load(html);

  try {
    // Extract market and submarket from URL
    const urlParts = url.split('/');
    const marketRaw = urlParts[urlParts.indexOf('locations') + 1]?.replace(/-/g, ' ') || '';
    const subMarketRaw = urlParts[urlParts.indexOf('locations') + 2]?.replace('.html', '').replace(/-/g, ' ') || '';

    // Capitalize properly: "san diego" -> "San Diego"
    const market = marketRaw.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    const subMarket = subMarketRaw.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

    // Extract community name and description
    const communityName = $('h1').first().text().trim() ||
                          $('.property-name').text().trim() ||
                          $('[data-property-name]').text().trim();

    const communityDescription = $('.property-description').text().trim() ||
                                 $('[data-description]').text().trim() ||
                                 $('meta[name="description"]').attr('content');

    // Extract location details
    const addressText = $('.address, .property-address, [data-address]').text().trim();
    const cityStateZip = $('.city-state-zip, [data-city-state-zip]').text().trim();

    // Extract amenities
    const amenities: string[] = [];
    $('.amenity, [data-amenity]').each((_, el) => {
      const amenity = $(el).text().trim();
      if (amenity) amenities.push(amenity);
    });

    // Extract suites/availabilities
    const suites: ExtractedSuite[] = [];
    $('.suite, .availability-row, [data-suite]').each((_, el) => {
      const suiteEl = $(el);

      const suiteNumberRaw = suiteEl.find('.suite-number, [data-suite-number]').text().trim() ||
                             suiteEl.attr('data-suite-number') || '';
      // Remove "Suite" prefix if present
      const suiteNumber = suiteNumberRaw.replace(/^suite\s*/i, '').trim();

      const sfText = suiteEl.find('.square-footage, [data-square-footage]').text().trim() ||
                     suiteEl.attr('data-square-footage') || '0';
      const squareFootage = parseInt(sfText.replace(/[^\d]/g, '')) || 0;

      const floorText = suiteEl.find('.floor, [data-floor]').text().trim();
      const floor = floorText ? parseInt(floorText.replace(/[^\d]/g, '')) : undefined;

      const availability = suiteEl.find('.availability, [data-availability]').text().trim() ||
                          suiteEl.attr('data-availability');

      const rateText = suiteEl.find('.rate, [data-rate]').text().trim();
      const rentalRate = rateText ? parseFloat(rateText.replace(/[^\d.]/g, '')) : undefined;

      const workspaceType = suiteEl.find('[data-workspace-type]').text().trim() ||
                           suiteEl.attr('data-workspace-type');

      const layoutType = suiteEl.find('[data-layout-type]').text().trim() ||
                        suiteEl.attr('data-layout-type');

      const features: string[] = [];
      suiteEl.find('.feature, [data-feature]').each((_, featureEl) => {
        const feature = $(featureEl).text().trim();
        if (feature) features.push(feature);
      });

      if (suiteNumber && squareFootage > 0) {
        suites.push({
          suiteNumber,
          squareFootage,
          floor,
          availability,
          rentalRate,
          workspaceType,
          layoutType,
          features: features.length > 0 ? features : undefined
        });
      }
    });

    // Extract building information
    const buildingName = $('.building-name, [data-building-name]').text().trim() || communityName;
    const totalFloorsText = $('.total-floors, [data-total-floors]').text().trim();
    const yearBuiltText = $('.year-built, [data-year-built]').text().trim();
    const parkingRatioText = $('.parking-ratio, [data-parking-ratio]').text().trim();

    const building: ExtractedBuilding | undefined = buildingName ? {
      name: buildingName,
      address: addressText || '',
      city: cityStateZip.split(',')[0]?.trim() || '',
      state: cityStateZip.split(',')[1]?.trim().split(' ')[0] || 'CA',
      zipCode: cityStateZip.split(',')[1]?.trim().split(' ')[1] || '',
      totalFloors: totalFloorsText ? parseInt(totalFloorsText.replace(/[^\d]/g, '')) : undefined,
      yearBuilt: yearBuiltText ? parseInt(yearBuiltText.replace(/[^\d]/g, '')) : undefined,
      parkingRatio: parkingRatioText ? parseFloat(parkingRatioText.replace(/[^\d.]/g, '')) : undefined
    } : undefined;

    const property: ExtractedProperty = {
      community: {
        name: communityName,
        description: communityDescription,
        amenities: amenities.length > 0 ? amenities : undefined,
        location: addressText ? {
          address: addressText,
          city: cityStateZip.split(',')[0]?.trim(),
          state: 'CA',
          zipCode: cityStateZip.split(',')[1]?.trim().split(' ')[1]
        } : undefined
      },
      building,
      suites,
      market,
      subMarket
    };

    return property;
  } catch (error) {
    console.error('Error extracting property data:', error);
    return null;
  }
}

/**
 * Validate extracted property data
 */
export function validatePropertyData(property: ExtractedProperty): boolean {
  if (!property.community?.name) return false;
  if (!property.market) return false;
  if (!property.subMarket) return false;
  if (property.suites.length === 0) return false;

  return true;
}
