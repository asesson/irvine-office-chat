/**
 * TypingIndicator Component
 * Displays an animated "..." indicator when the assistant is typing
 * Shows three bouncing dots with staggered animation
 */

import React from 'react';

interface TypingIndicatorProps {
  /** Additional CSS classes */
  className?: string;
  /** Variant style */
  variant?: 'default' | 'compact';
}

export default function TypingIndicator({
  className = '',
  variant = 'default'
}: TypingIndicatorProps) {
  const isCompact = variant === 'compact';

  return (
    <div
      className={`flex justify-start ${className}`}
      role="status"
      aria-label="Assistant is typing"
    >
      <div className={`bg-white border border-gray-200 rounded-lg ${
        isCompact ? 'px-3 py-2' : 'px-4 py-3'
      }`}>
        <div className="flex space-x-2 items-center">
          {/* Three bouncing dots */}
          <div
            className={`bg-gray-400 rounded-full animate-bounce ${
              isCompact ? 'w-1.5 h-1.5' : 'w-2 h-2'
            }`}
            style={{ animationDelay: '0ms', animationDuration: '1s' }}
          />
          <div
            className={`bg-gray-400 rounded-full animate-bounce ${
              isCompact ? 'w-1.5 h-1.5' : 'w-2 h-2'
            }`}
            style={{ animationDelay: '150ms', animationDuration: '1s' }}
          />
          <div
            className={`bg-gray-400 rounded-full animate-bounce ${
              isCompact ? 'w-1.5 h-1.5' : 'w-2 h-2'
            }`}
            style={{ animationDelay: '300ms', animationDuration: '1s' }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Inline variant for use within message streams
 */
export function TypingIndicatorInline({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex space-x-1 items-center ${className}`}>
      <span
        className="w-1 h-1 bg-gray-500 rounded-full animate-bounce"
        style={{ animationDelay: '0ms', animationDuration: '1s' }}
      />
      <span
        className="w-1 h-1 bg-gray-500 rounded-full animate-bounce"
        style={{ animationDelay: '150ms', animationDuration: '1s' }}
      />
      <span
        className="w-1 h-1 bg-gray-500 rounded-full animate-bounce"
        style={{ animationDelay: '300ms', animationDuration: '1s' }}
      />
    </span>
  );
}
