/**
 * ScheduleTourModal Component
 * Modal for scheduling property tours with date/time selection
 * Pre-fills property context and validates tour requests
 */

'use client';

import { useState } from 'react';
import { Calendar, X, CheckCircle, Building, Mail, Phone, User, Clock } from 'lucide-react';

export interface PropertyContext {
  suiteId?: number;
  suiteNumber?: string;
  buildingName?: string;
  squareFootage?: number;
}

export interface ScheduleTourModalProps {
  /** Property context for pre-filling */
  propertyContext?: PropertyContext;
  /** Callback when tour is scheduled */
  onSubmit: (formData: TourFormData) => Promise<void>;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Whether modal is open */
  isOpen: boolean;
}

export interface TourFormData {
  name: string;
  email: string;
  phone: string;
  preferredDate: string;
  preferredTime: string;
  additionalNotes: string;
  propertyContext?: PropertyContext;
}

export default function ScheduleTourModal({
  propertyContext,
  onSubmit,
  onClose,
  isOpen
}: ScheduleTourModalProps) {
  const [formData, setFormData] = useState<TourFormData>({
    name: '',
    email: '',
    phone: '',
    preferredDate: '',
    preferredTime: '',
    additionalNotes: propertyContext
      ? `Tour request for ${propertyContext.buildingName ? `${propertyContext.buildingName}` : 'property'}${propertyContext.suiteNumber ? `, Suite ${propertyContext.suiteNumber}` : ''}${propertyContext.squareFootage ? ` (${propertyContext.squareFootage.toLocaleString()} SF)` : ''}`
      : '',
    propertyContext
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: keyof TourFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setError(null);
  };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      setError('Please enter your name');
      return false;
    }
    if (!formData.email.trim()) {
      setError('Please enter your email');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError('Please enter a valid email address');
      return false;
    }
    if (!formData.phone.trim()) {
      setError('Please enter your phone number');
      return false;
    }
    if (!formData.preferredDate) {
      setError('Please select a preferred date');
      return false;
    }
    if (!formData.preferredTime) {
      setError('Please select a preferred time');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await onSubmit(formData);
      setIsSuccess(true);
      setTimeout(() => {
        onClose();
        setIsSuccess(false);
        setFormData({
          name: '',
          email: '',
          phone: '',
          preferredDate: '',
          preferredTime: '',
          additionalNotes: '',
          propertyContext: undefined
        });
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule tour');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate available time slots (9 AM - 5 PM)
  const timeSlots = [
    '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
    '01:00 PM', '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM'
  ];

  // Get minimum date (tomorrow)
  const getMinDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  };

  // Get maximum date (3 months from now)
  const getMaxDate = () => {
    const maxDate = new Date();
    maxDate.setMonth(maxDate.getMonth() + 3);
    return maxDate.toISOString().split('T')[0];
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto rounded-lg">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b-2 border-gray-100 p-6 rounded-t-lg">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-[2.2rem] font-semibold mb-2 flex items-center gap-2 text-[#2c2c2c]">
                <Calendar className="h-6 w-6 text-[#da291c]" />
                Schedule a Tour
              </h2>
              <p className="text-[#595959] text-[1.3rem]">
                Choose your preferred date and time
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

          {/* Property Context Badge */}
          {propertyContext && (
            <div className="mt-4 bg-red-50 p-3 rounded-lg border border-red-100">
              <div className="flex items-center gap-2 text-[1.3rem] text-[#2c2c2c]">
                <Building className="h-4 w-4 text-[#da291c]" />
                <span className="font-medium">
                  {propertyContext.buildingName}
                  {propertyContext.suiteNumber && ` - Suite ${propertyContext.suiteNumber}`}
                </span>
              </div>
              {propertyContext.squareFootage && (
                <p className="text-[1.2rem] text-[#595959] mt-1 ml-6">
                  {propertyContext.squareFootage.toLocaleString()} sq ft
                </p>
              )}
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Success State */}
          {isSuccess && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0" />
              <div>
                <p className="text-green-900 font-medium">Tour scheduled successfully!</p>
                <p className="text-green-700 text-sm">We'll send you a confirmation email shortly.</p>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-900 text-sm">{error}</p>
            </div>
          )}

          {/* Name Field */}
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4" />
                Name *
              </div>
            </label>
            <input
              type="text"
              id="name"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
              placeholder="John Doe"
              required
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Email Field */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Email *
              </div>
            </label>
            <input
              type="email"
              id="email"
              value={formData.email}
              onChange={(e) => handleChange('email', e.target.value)}
              className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
              placeholder="john@example.com"
              required
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Phone Field */}
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                Phone *
              </div>
            </label>
            <input
              type="tel"
              id="phone"
              value={formData.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
              placeholder="(555) 123-4567"
              required
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Date and Time Selection */}
          <div className="grid grid-cols-2 gap-4">
            {/* Preferred Date */}
            <div>
              <label htmlFor="preferredDate" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Preferred Date *
                </div>
              </label>
              <input
                type="date"
                id="preferredDate"
                value={formData.preferredDate}
                onChange={(e) => handleChange('preferredDate', e.target.value)}
                min={getMinDate()}
                max={getMaxDate()}
                className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
                required
                disabled={isSubmitting || isSuccess}
              />
            </div>

            {/* Preferred Time */}
            <div>
              <label htmlFor="preferredTime" className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Preferred Time *
                </div>
              </label>
              <select
                id="preferredTime"
                value={formData.preferredTime}
                onChange={(e) => handleChange('preferredTime', e.target.value)}
                className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
                required
                disabled={isSubmitting || isSuccess}
              >
                <option value="">Select time</option>
                {timeSlots.map(slot => (
                  <option key={slot} value={slot}>{slot}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Additional Notes */}
          <div>
            <label htmlFor="additionalNotes" className="block text-sm font-medium text-gray-700 mb-2">
              Additional Notes (Optional)
            </label>
            <textarea
              id="additionalNotes"
              value={formData.additionalNotes}
              onChange={(e) => handleChange('additionalNotes', e.target.value)}
              rows={3}
              className="w-full px-4 py-2 text-[1.4rem] border border-gray-300 focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all resize-none"
              placeholder="Any specific questions or requirements..."
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Disclaimer */}
          <div className="bg-gray-50 border border-gray-200 p-3">
            <p className="text-[1.2rem] ic-text-gray">
              <strong>Note:</strong> Tour requests are subject to availability. You'll receive a confirmation email with final details within 24 hours.
            </p>
          </div>

          {/* Submit Button */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="ic-button flex-1 flex items-center justify-center"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isSuccess}
              className="ic-button ic-button-primary flex-1 disabled:bg-gray-400 disabled:border-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="animate-spin">⏳</span>
                  Scheduling...
                </>
              ) : (
                <>
                  <Calendar className="h-4 w-4" />
                  Schedule Tour
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
