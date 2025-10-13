/**
 * ContactForm Component
 * In-chat contact form with pre-fill logic for property context
 * Allows users to submit inquiries directly from the chat interface
 */

'use client';

import { useState } from 'react';
import { Send, X, CheckCircle, Building, Mail, Phone, User, MessageSquare } from 'lucide-react';

export interface PropertyContext {
  suiteId?: number;
  suiteNumber?: string;
  buildingName?: string;
  squareFootage?: number;
}

export interface ContactFormProps {
  /** Property context for pre-filling */
  propertyContext?: PropertyContext;
  /** Callback when form is submitted */
  onSubmit: (formData: ContactFormData) => Promise<void>;
  /** Callback when form is closed */
  onClose: () => void;
  /** Whether form is open */
  isOpen: boolean;
}

export interface ContactFormData {
  name: string;
  email: string;
  phone: string;
  message: string;
  propertyContext?: PropertyContext;
}

export default function ContactForm({
  propertyContext,
  onSubmit,
  onClose,
  isOpen
}: ContactFormProps) {
  const [formData, setFormData] = useState<ContactFormData>({
    name: '',
    email: '',
    phone: '',
    message: propertyContext
      ? `I'm interested in ${propertyContext.buildingName ? `${propertyContext.buildingName}` : 'this property'}${propertyContext.suiteNumber ? `, Suite ${propertyContext.suiteNumber}` : ''}${propertyContext.squareFootage ? ` (${propertyContext.squareFootage.toLocaleString()} SF)` : ''}. Please contact me with more information.`
      : '',
    propertyContext
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: keyof ContactFormData, value: string) => {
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
    if (!formData.message.trim()) {
      setError('Please enter a message');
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
          message: '',
          propertyContext: undefined
        });
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit form');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-lg shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b-2 border-gray-100 p-6 rounded-t-lg">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-[2.2rem] font-semibold mb-2 flex items-center gap-2 text-[#2c2c2c]">
                <Mail className="h-6 w-6 text-[#da291c]" />
                Contact Us
              </h2>
              <p className="text-[#595959] text-[1.3rem]">
                We'll get back to you within 24 hours
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600"
              aria-label="Close form"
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
                <p className="text-green-900 font-medium">Message sent successfully!</p>
                <p className="text-green-700 text-sm">We'll be in touch soon.</p>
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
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
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all"
              placeholder="(555) 123-4567"
              required
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Message Field */}
          <div>
            <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Message *
              </div>
            </label>
            <textarea
              id="message"
              value={formData.message}
              onChange={(e) => handleChange('message', e.target.value)}
              rows={5}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#da291c] focus:border-black outline-none transition-all resize-none"
              placeholder="Tell us about your office space needs..."
              required
              disabled={isSubmitting || isSuccess}
            />
          </div>

          {/* Disclaimer */}
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
            <p className="text-xs text-gray-600">
              By submitting this form, you consent to being contacted by Irvine Company regarding your inquiry.
              We respect your privacy and will not share your information.
            </p>
          </div>

          {/* Submit Button */}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isSuccess}
              className="flex-1 px-6 py-3 ic-button ic-button-primary disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="animate-spin">⏳</span>
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Send Message
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
