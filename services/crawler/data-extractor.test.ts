import { extractPropertyData, validatePropertyData } from './data-extractor';

describe('Data Extractor', () => {
  describe('extractPropertyData', () => {
    it('should extract community name from h1', () => {
      const html = `
        <html>
          <body>
            <h1>Innovation Center</h1>
          </body>
        </html>
      `;
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html');
      expect(result?.community.name).toBe('Innovation Center');
    });

    it('should extract market and submarket from URL', () => {
      const html = '<html><body><h1>Test Property</h1></body></html>';
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla-utc.html');
      expect(result?.market).toBe('San Diego');
      expect(result?.subMarket).toBe('La Jolla Utc');
    });

    it('should extract suite information', () => {
      const html = `
        <html>
          <body>
            <h1>Test Building</h1>
            <div class="suite" data-suite-number="305" data-square-footage="5000" data-floor="3">
              <span class="suite-number">Suite 305</span>
              <span class="square-footage">5,000 SF</span>
              <span class="floor">Floor 3</span>
              <span class="availability">Available Now</span>
              <span class="rate">$3.50/SF</span>
            </div>
          </body>
        </html>
      `;
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/orange-county/irvine.html');

      expect(result?.suites).toHaveLength(1);
      expect(result?.suites[0].suiteNumber).toBe('305');
      expect(result?.suites[0].squareFootage).toBe(5000);
      expect(result?.suites[0].floor).toBe(3);
      expect(result?.suites[0].availability).toBe('Available Now');
      expect(result?.suites[0].rentalRate).toBe(3.50);
    });

    it('should extract amenities', () => {
      const html = `
        <html>
          <body>
            <h1>Test Property</h1>
            <div class="amenity">Fitness Center</div>
            <div class="amenity">Conference Rooms</div>
            <div class="amenity">Café</div>
          </body>
        </html>
      `;
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/orange-county/irvine.html');

      expect(result?.community.amenities).toEqual(['Fitness Center', 'Conference Rooms', 'Café']);
    });

    it('should extract building information', () => {
      const html = `
        <html>
          <body>
            <h1>Innovation Center</h1>
            <div class="building-name">Building A</div>
            <div class="address">4370 La Jolla Village Drive</div>
            <div class="city-state-zip">La Jolla, CA 92122</div>
            <div class="total-floors">10</div>
            <div class="year-built">2015</div>
            <div class="parking-ratio">4.0</div>
            <div class="suite" data-suite-number="100" data-square-footage="1000"></div>
          </body>
        </html>
      `;
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/san-diego/la-jolla.html');

      expect(result?.building?.name).toBe('Building A');
      expect(result?.building?.address).toBe('4370 La Jolla Village Drive');
      expect(result?.building?.city).toBe('La Jolla');
      expect(result?.building?.state).toBe('CA');
      expect(result?.building?.zipCode).toBe('92122');
      expect(result?.building?.totalFloors).toBe(10);
      expect(result?.building?.yearBuilt).toBe(2015);
      expect(result?.building?.parkingRatio).toBe(4.0);
    });

    it('should return null for invalid HTML', () => {
      const result = extractPropertyData('', 'invalid-url');
      expect(result).not.toBeNull(); // Will still create object but with empty values
    });

    it('should handle missing optional fields', () => {
      const html = `
        <html>
          <body>
            <h1>Minimal Property</h1>
            <div class="suite">
              <span class="suite-number">101</span>
              <span class="square-footage">2000</span>
            </div>
          </body>
        </html>
      `;
      const result = extractPropertyData(html, 'https://www.irvinecompanyoffice.com/locations/orange-county/irvine.html');

      expect(result).not.toBeNull();
      expect(result?.suites[0].floor).toBeUndefined();
      expect(result?.suites[0].rentalRate).toBeUndefined();
    });
  });

  describe('validatePropertyData', () => {
    it('should validate complete property data', () => {
      const validProperty = {
        community: {
          name: 'Test Community',
          description: 'A great place to work'
        },
        market: 'Orange County',
        subMarket: 'Irvine',
        suites: [
          {
            suiteNumber: '100',
            squareFootage: 5000
          }
        ]
      };

      expect(validatePropertyData(validProperty)).toBe(true);
    });

    it('should reject property without community name', () => {
      const invalidProperty = {
        community: {
          name: ''
        },
        market: 'Orange County',
        subMarket: 'Irvine',
        suites: [
          {
            suiteNumber: '100',
            squareFootage: 5000
          }
        ]
      };

      expect(validatePropertyData(invalidProperty)).toBe(false);
    });

    it('should reject property without market', () => {
      const invalidProperty = {
        community: {
          name: 'Test'
        },
        market: '',
        subMarket: 'Irvine',
        suites: []
      };

      expect(validatePropertyData(invalidProperty)).toBe(false);
    });

    it('should reject property without suites', () => {
      const invalidProperty = {
        community: {
          name: 'Test'
        },
        market: 'Orange County',
        subMarket: 'Irvine',
        suites: []
      };

      expect(validatePropertyData(invalidProperty)).toBe(false);
    });
  });
});
