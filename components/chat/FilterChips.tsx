/**
 * FilterChips Component
 * Quick action buttons for common search filters
 * Helps users quickly refine their search with predefined filters
 */

'use client';

import { Building, Calendar, Zap, Beaker, Users, Square } from 'lucide-react';

export interface FilterChip {
  id: string;
  label: string;
  icon?: React.ReactNode;
  query: string;
  color?: 'blue' | 'green' | 'purple' | 'orange' | 'pink' | 'indigo';
}

export interface FilterChipsProps {
  /** Callback when a chip is clicked */
  onChipClick: (chip: FilterChip) => void;
  /** Custom chips to display (optional) */
  customChips?: FilterChip[];
  /** Show default chips */
  showDefaults?: boolean;
  /** Variant style */
  variant?: 'default' | 'compact';
  /** Additional CSS classes */
  className?: string;
}

// Default quick action chips
const defaultChips: FilterChip[] = [
  {
    id: 'under-5k',
    label: 'Under 5k SF',
    icon: <Square className="h-3.5 w-3.5" />,
    query: 'office space under 5000 square feet',
    color: 'blue'
  },
  {
    id: '5k-10k',
    label: '5k-10k SF',
    icon: <Building className="h-3.5 w-3.5" />,
    query: 'office space between 5000 and 10000 square feet',
    color: 'indigo'
  },
  {
    id: 'move-in-ready',
    label: 'Move-in Ready',
    icon: <Zap className="h-3.5 w-3.5" />,
    query: 'move-in ready office space available now',
    color: 'green'
  },
  {
    id: 'open-layout',
    label: 'Open Layout',
    icon: <Users className="h-3.5 w-3.5" />,
    query: 'office space with open layout',
    color: 'orange'
  },
  {
    id: 'this-month',
    label: 'Available This Month',
    icon: <Calendar className="h-3.5 w-3.5" />,
    query: 'office space available within 30 days',
    color: 'pink'
  }
];

const colorClasses = {
  blue: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black',
  green: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black',
  purple: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black',
  orange: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black',
  pink: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black',
  indigo: 'bg-white text-black border-gray-300 hover:bg-neutral-50 hover:border-black'
};

export default function FilterChips({
  onChipClick,
  customChips,
  showDefaults = true,
  variant = 'default',
  className = ''
}: FilterChipsProps) {
  const isCompact = variant === 'compact';
  const chipsToDisplay = customChips || (showDefaults ? defaultChips : []);

  if (chipsToDisplay.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {chipsToDisplay.map((chip) => (
        <button
          key={chip.id}
          onClick={() => onChipClick(chip)}
          className={`
            inline-flex items-center gap-1.5
            border
            transition-all duration-200
            ${isCompact ? 'px-3 py-1 text-xs' : 'px-4 py-2 text-sm'}
            ${colorClasses[chip.color || 'blue']}
            font-medium
          `}
          aria-label={`Filter by ${chip.label}`}
        >
          {chip.icon}
          <span>{chip.label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * FilterChipsSection - Full section with title and chips
 */
export function FilterChipsSection({
  title = "Quick Actions",
  subtitle,
  onChipClick,
  customChips,
  showDefaults = true,
  variant = 'default'
}: FilterChipsProps & { title?: string; subtitle?: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4 shadow-sm">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
        {subtitle && (
          <p className="text-xs text-gray-600 mt-1">{subtitle}</p>
        )}
      </div>
      <FilterChips
        onChipClick={onChipClick}
        customChips={customChips}
        showDefaults={showDefaults}
        variant={variant}
      />
    </div>
  );
}
