/**
 * PropertyResultCard Component
 * Displays property/suite results in the chat interface
 * Optimized for conversational context with CTAs
 */

'use client';

import { Building, MapPin, Square, Calendar, Phone, Mail } from 'lucide-react';

export interface SuiteData {
  id: number;
  suite_number: string;
  square_footage: number;
  floor_number?: number;
  is_available: boolean;
  availability_date?: string;
  rental_rate?: string;
  workspace_type?: string;
  layout_type?: string;
  building?: {
    id: number;
    name: string;
    address: string;
  };
  images?: Array<{
    id: number;
    image_type: string;
    url: string;
    alt_text: string;
  }>;
}

export interface PropertyResultCardProps {
  suite: SuiteData;
  /** Callback when user clicks to view details */
  onViewDetails?: (suiteId: number) => void;
  /** Callback when user clicks to schedule tour */
  onScheduleTour?: (suiteId: number) => void;
  /** Callback when user clicks to contact */
  onContact?: (suiteId: number) => void;
  /** Callback when user clicks on images to open gallery */
  onViewGallery?: (images: Array<{ url: string; alt_text: string }>, startIndex: number) => void;
  /** Compact variant for inline display */
  variant?: 'default' | 'compact';
}

export default function PropertyResultCard({
  suite,
  onViewDetails,
  onScheduleTour,
  onContact,
  onViewGallery,
  variant = 'default'
}: PropertyResultCardProps) {
  const isCompact = variant === 'compact';

  const formatSquareFeet = (sqft: number) => {
    return new Intl.NumberFormat('en-US').format(sqft);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Contact for details';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const formatRate = (rate?: string) => {
    if (!rate) return 'Contact for pricing';
    const numRate = parseFloat(rate);
    if (isNaN(numRate)) return 'Contact for pricing';
    return `$${numRate.toFixed(2)}/SF/Month`;
  };

  // Get the first interior image for display
  const featuredImage = suite.images?.find(img => img.image_type === 'interior');

  return (
    <div className={`ic-card overflow-hidden hover:shadow-lg transition-all ${
      isCompact ? '' : ''
    }`}>
      {/* Featured Image */}
      {featuredImage && !isCompact && (
        <div className="relative h-48 w-full bg-gray-200 cursor-pointer" onClick={() => onViewGallery?.(suite.images?.map(img => ({ url: img.url, alt_text: img.alt_text })) || [], 0)}>
          <img
            src={featuredImage.url}
            alt={featuredImage.alt_text}
            className="w-full h-full object-cover"
          />
          {suite.is_available && (
            <div className="absolute top-2 right-2 bg-green-100 text-green-800 text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wide">
              Available
            </div>
          )}
          {suite.images && suite.images.length > 1 && (
            <div className="absolute bottom-2 right-2 bg-black bg-opacity-60 text-white text-xs px-2 py-1 rounded">
              +{suite.images.length - 1} photos
            </div>
          )}
        </div>
      )}

      {/* Photo Gallery Thumbnails */}
      {suite.images && suite.images.length > 0 && !isCompact && (
        <div className="flex gap-2 p-2 bg-gray-50 overflow-x-auto">
          {suite.images.slice(0, 4).map((image, index) => (
            <div
              key={image.id}
              className="relative flex-shrink-0 w-20 h-20 bg-gray-200 rounded cursor-pointer hover:opacity-80 transition-opacity"
              onClick={() => onViewGallery?.(suite.images?.map(img => ({ url: img.url, alt_text: img.alt_text })) || [], index)}
            >
              <img
                src={image.url}
                alt={image.alt_text}
                className="w-full h-full object-cover rounded"
              />
              {image.image_type === 'floor_plan' && (
                <div className="absolute bottom-0 left-0 right-0 bg-black bg-opacity-70 text-white text-[10px] text-center py-0.5">
                  Floor Plan
                </div>
              )}
            </div>
          ))}
          {suite.images.length > 4 && (
            <div
              className="flex-shrink-0 w-20 h-20 bg-gray-300 rounded flex items-center justify-center cursor-pointer hover:bg-gray-400 transition-colors"
              onClick={() => onViewGallery?.(suite.images?.map(img => ({ url: img.url, alt_text: img.alt_text })) || [], 4)}
            >
              <span className="text-sm font-semibold text-gray-700">+{suite.images.length - 4}</span>
            </div>
          )}
        </div>
      )}

      <div className={isCompact ? 'p-3' : 'p-4'}>
        {/* Header */}
        <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <Building className={`ic-text-primary ${isCompact ? 'h-4 w-4' : 'h-5 w-5'}`} />
            <h3 className={`font-bold ic-text-dark ${isCompact ? 'text-[1.3rem]' : 'text-[1.6rem]'}`}>
              {suite.building?.name || 'Property'}
            </h3>
          </div>
          <div className="flex items-center ic-text-gray text-[1.3rem] gap-1">
            <MapPin className="h-3 w-3" />
            <span className="text-[1.2rem]">{suite.building?.address || 'Address not available'}</span>
          </div>
        </div>
        {suite.is_available && !featuredImage && (
          <span className="bg-green-100 text-green-800 text-[1.1rem] font-semibold px-2 py-1 rounded-full uppercase tracking-wide">
            Available
          </span>
        )}
      </div>

      {/* Suite Details */}
      <div className={`grid gap-2 mb-3 ${isCompact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
        <div className="flex items-center gap-2">
          <Square className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-xs text-gray-600">Suite</div>
            <div className="font-semibold text-sm">{suite.suite_number}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Building className="h-4 w-4 text-gray-500" />
          <div>
            <div className="text-xs text-gray-600">Size</div>
            <div className="font-semibold text-sm">{formatSquareFeet(suite.square_footage)} SF</div>
          </div>
        </div>

        {suite.floor_number !== undefined && (
          <div className="flex items-center gap-2">
            <div className="h-4 w-4 flex items-center justify-center text-gray-500 font-bold text-xs">
              #
            </div>
            <div>
              <div className="text-xs text-gray-600">Floor</div>
              <div className="font-semibold text-sm">{suite.floor_number}</div>
            </div>
          </div>
        )}

        {suite.availability_date && (
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-gray-500" />
            <div>
              <div className="text-xs text-gray-600">Available</div>
              <div className="font-semibold text-sm text-xs">{formatDate(suite.availability_date)}</div>
            </div>
          </div>
        )}
      </div>

      {/* Type & Layout */}
      {(suite.workspace_type || suite.layout_type) && (
        <div className="flex gap-2 mb-3 flex-wrap">
          {suite.workspace_type && (
            <span className="bg-red-50 ic-text-primary text-[1.1rem] px-2 py-1 rounded uppercase tracking-wide font-medium">
              {suite.workspace_type}
            </span>
          )}
          {suite.layout_type && (
            <span className="bg-gray-100 text-gray-800 text-[1.1rem] px-2 py-1 rounded uppercase tracking-wide font-medium">
              {suite.layout_type} layout
            </span>
          )}
        </div>
      )}

      {/* Pricing */}
      <div className="bg-gray-50 rounded p-3 mb-3 border border-gray-200">
        <div className="flex justify-between items-center">
          <span className="text-[1.3rem] ic-text-gray">Lease Rate:</span>
          <span className="text-[1.6rem] font-bold ic-text-primary">
            {formatRate(suite.rental_rate)}
          </span>
        </div>
      </div>

      {/* CTAs */}
      <div className={`grid gap-2 ${isCompact ? 'grid-cols-1' : 'grid-cols-3'}`}>
        <button
          onClick={() => onScheduleTour?.(suite.id)}
          className="ic-button ic-button-primary flex items-center justify-center gap-1"
        >
          <Calendar className="h-4 w-4" />
          Schedule Tour
        </button>

        <button
          onClick={() => onContact?.(suite.id)}
          className="ic-button flex items-center justify-center gap-1"
        >
          <Phone className="h-4 w-4" />
          Contact
        </button>

        <button
          onClick={() => onViewDetails?.(suite.id)}
          className="ic-button flex items-center justify-center gap-1"
        >
          <Mail className="h-4 w-4" />
          Details
        </button>
      </div>

        {/* Disclaimer */}
        <div className="mt-3 pt-3 border-t border-gray-200">
          <p className="text-[1.1rem] ic-text-gray italic">
            Contact Irvine Company for the most current pricing and availability
          </p>
        </div>
      </div>
    </div>
  );
}
