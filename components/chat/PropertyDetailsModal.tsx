/**
 * PropertyDetailsModal Component
 * Comprehensive property details modal with images, amenities, and CTAs
 * Displays full suite information in an organized, visually appealing format
 */

'use client';

import { useState } from 'react';
import { X, Building, MapPin, Square, Calendar, DollarSign, Layers, Info, Phone, Mail, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import type { SuiteData } from './PropertyResultCard';

export interface PropertyDetailsModalProps {
  /** Suite data to display */
  suite: SuiteData | null;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Whether modal is open */
  isOpen: boolean;
  /** Callback for scheduling tour */
  onScheduleTour?: (suiteId: number) => void;
  /** Callback for contact */
  onContact?: (suiteId: number) => void;
}

export default function PropertyDetailsModal({
  suite,
  onClose,
  isOpen,
  onScheduleTour,
  onContact
}: PropertyDetailsModalProps) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  if (!isOpen || !suite) return null;

  const formatSquareFeet = (sqft: number) => {
    return new Intl.NumberFormat('en-US').format(sqft);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Contact for details';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  };

  const formatRate = (rate?: string) => {
    if (!rate) return 'Contact for pricing';
    const numRate = parseFloat(rate);
    if (isNaN(numRate)) return 'Contact for pricing';
    return `$${numRate.toFixed(2)}/SF/Month`;
  };

  const images = suite.images || [];
  const currentImage = images[currentImageIndex];

  const goToNextImage = () => {
    setCurrentImageIndex((prev) => (prev + 1) % images.length);
  };

  const goToPreviousImage = () => {
    setCurrentImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto my-8">
        {/* Header with Close Button */}
        <div className="sticky top-0 z-10 bg-white border-b-2 border-gray-100 px-6 py-4 rounded-t-lg flex justify-between items-start">
          <div>
            <h2 className="text-[2.2rem] font-semibold flex items-center gap-2 text-[#2c2c2c]">
              <Building className="h-6 w-6 text-[#da291c]" />
              {suite.building?.name || 'Property Details'}
            </h2>
            <p className="text-[#595959] text-[1.3rem] mt-1 flex items-center gap-1">
              <MapPin className="h-4 w-4" />
              {suite.building?.address || 'Address not available'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Image Gallery */}
        {images.length > 0 && (
          <div className="relative h-96 bg-gray-900">
            <img
              src={currentImage.url}
              alt={currentImage.alt_text}
              className="w-full h-full object-contain"
            />

            {/* Image Navigation */}
            {images.length > 1 && (
              <>
                <button
                  onClick={goToPreviousImage}
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 p-2 bg-black bg-opacity-50 rounded-full text-white hover:bg-opacity-70 transition-all"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>

                <button
                  onClick={goToNextImage}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 p-2 bg-black bg-opacity-50 rounded-full text-white hover:bg-opacity-70 transition-all"
                  aria-label="Next image"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>

                {/* Image Counter */}
                <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-60 text-white px-3 py-1 rounded-full text-sm">
                  {currentImageIndex + 1} / {images.length}
                </div>

                {/* Image Type Badge */}
                {currentImage.image_type && (
                  <div className="absolute top-4 right-4 bg-blue-600 text-white px-3 py-1 rounded-full text-xs font-medium uppercase">
                    {currentImage.image_type.replace('_', ' ')}
                  </div>
                )}
              </>
            )}

            {/* Availability Badge */}
            {suite.is_available && (
              <div className="absolute top-4 left-4 bg-green-500 text-white px-4 py-2 rounded-full text-sm font-semibold shadow-lg">
                Available Now
              </div>
            )}
          </div>
        )}

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div className="flex gap-2 p-4 bg-gray-50 overflow-x-auto">
            {images.map((image, index) => (
              <button
                key={image.id}
                onClick={() => setCurrentImageIndex(index)}
                className={`relative flex-shrink-0 w-20 h-20 rounded overflow-hidden transition-all ${
                  index === currentImageIndex
                    ? 'ring-4 ring-blue-500 opacity-100'
                    : 'opacity-60 hover:opacity-100'
                }`}
              >
                <img
                  src={image.url}
                  alt={`Thumbnail ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        {/* Details Section */}
        <div className="p-6 space-y-6">
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <Square className="h-5 w-5" />
                <span className="text-xs font-medium uppercase">Suite</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{suite.suite_number}</p>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-blue-600 mb-2">
                <Layers className="h-5 w-5" />
                <span className="text-xs font-medium uppercase">Size</span>
              </div>
              <p className="text-2xl font-bold text-gray-900">{formatSquareFeet(suite.square_footage)}</p>
              <p className="text-xs text-gray-600">square feet</p>
            </div>

            {suite.floor_number !== undefined && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-blue-600 mb-2">
                  <Building className="h-5 w-5" />
                  <span className="text-xs font-medium uppercase">Floor</span>
                </div>
                <p className="text-2xl font-bold text-gray-900">{suite.floor_number}</p>
              </div>
            )}

            {suite.availability_date && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-blue-600 mb-2">
                  <Calendar className="h-5 w-5" />
                  <span className="text-xs font-medium uppercase">Available</span>
                </div>
                <p className="text-sm font-bold text-gray-900">{formatDate(suite.availability_date)}</p>
              </div>
            )}
          </div>

          {/* Pricing */}
          <div className="bg-gradient-to-r from-[#2c2c2c] to-[#3a3a3a] rounded-lg p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm mb-1">Lease Rate</p>
                <p className="text-3xl font-bold">{formatRate(suite.rental_rate)}</p>
              </div>
              <DollarSign className="h-12 w-12 opacity-30" />
            </div>
          </div>

          {/* Property Type & Layout */}
          {(suite.workspace_type || suite.layout_type) && (
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <Info className="h-5 w-5 text-blue-600" />
                Property Features
              </h3>
              <div className="flex gap-2 flex-wrap">
                {suite.workspace_type && (
                  <span className="bg-blue-100 text-blue-800 px-4 py-2 rounded-lg font-medium">
                    {suite.workspace_type}
                  </span>
                )}
                {suite.layout_type && (
                  <span className="bg-gray-100 text-gray-800 px-4 py-2 rounded-lg font-medium">
                    {suite.layout_type} layout
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Contact Information */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Contact Information</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-gray-700">
                <Phone className="h-5 w-5 text-blue-600" />
                <a href="tel:8586587700" className="hover:text-blue-600 font-medium">
                  (858) 658-7700
                </a>
              </div>
              <div className="flex items-center gap-3 text-gray-700">
                <Mail className="h-5 w-5 text-blue-600" />
                <a href="mailto:leasing@irvinecompanyoffice.com" className="hover:text-blue-600 font-medium">
                  leasing@irvinecompanyoffice.com
                </a>
              </div>
              <div className="flex items-center gap-3 text-gray-700">
                <ExternalLink className="h-5 w-5 text-blue-600" />
                <a
                  href="https://www.irvinecompanyoffice.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-blue-600 font-medium"
                >
                  Visit Official Website
                </a>
              </div>
            </div>
          </div>

          {/* Disclaimer */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-xs text-yellow-900">
              <strong>Disclaimer:</strong> All information is subject to change without notice. Square footages are approximations.
              Please contact Irvine Company directly to verify current availability, pricing, and property details.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                onScheduleTour?.(suite.id);
                onClose();
              }}
              className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
            >
              <Calendar className="h-4 w-4" />
              Schedule Tour
            </button>

            <button
              onClick={() => {
                onContact?.(suite.id);
                onClose();
              }}
              className="flex-1 flex items-center justify-center gap-2 bg-white text-blue-600 border-2 border-blue-600 py-3 px-6 rounded-lg hover:bg-blue-50 transition-colors font-medium text-sm"
            >
              <Phone className="h-4 w-4" />
              Contact Us
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
