/**
 * TypeScript types matching database schema
 * These types represent the data captured from Irvine Company Office website
 */

export interface Building {
  id?: number;
  community_id?: number;
  name: string;
  address: string;
  city?: string;
  state?: string;
  zip_code?: string;
  total_floors?: number;
  year_built?: number;
  parking_ratio?: string;
  description?: string;
  amenities?: Record<string, any>;
  slug?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Suite {
  id?: number;
  building_id?: number;
  suite_number: string;
  square_footage: number;
  floor_number?: number;
  workspace_type?: string; // 'office', 'coworking', 'flex', etc.
  layout_type?: string; // 'open', 'private', 'mixed'
  is_available: boolean;
  availability_date?: string;
  rental_rate?: number | null; // numeric value only (e.g., 4.30)
  lease_type?: string | null; // e.g., "FSG+E", "NNN", "MG"
  features?: Record<string, any>;
  description?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Image {
  id?: number;
  entity_type: 'building' | 'suite' | 'community';
  entity_id?: number;
  image_type: 'floor_plan' | 'exterior' | 'interior' | 'amenity' | 'view';
  url: string;
  alt_text?: string;
  display_order?: number;
  metadata?: Record<string, any>;
  created_at?: string;
}

export interface SubMarket {
  id?: number;
  market_id?: number;
  name: string;
  slug?: string;
  description?: string;
}

export interface Community {
  id?: number;
  sub_market_id?: number;
  name: string;
  slug?: string;
  address?: string;
  city?: string;
  amenities?: Record<string, any>;
  description?: string;
}

/**
 * Captured property data from the extension
 */
export interface CapturedProperty {
  building: Building;
  suites: Suite[];
  images: CapturedImage[];
  subMarket?: string;
  community?: string;
  sourceUrl: string;
  capturedAt: string;
}

export interface CapturedImage {
  entityType: 'building' | 'suite';
  entityRef: string; // suite_number or 'building'
  imageType: 'floor_plan' | 'exterior' | 'interior' | 'amenity' | 'view';
  url: string;
  altText?: string;
  displayOrder?: number;
}

/**
 * Capture session tracking
 */
export interface CaptureSession {
  id: string;
  startedAt: string;
  completedAt?: string;
  propertiesCount: number;
  suitesCount: number;
  imagesCount: number;
  status: 'in_progress' | 'completed' | 'error';
  error?: string;
}

/**
 * Sync queue item
 */
export interface SyncQueueItem {
  id: string;
  property: CapturedProperty;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  attempts: number;
  lastAttempt?: string;
  error?: string;
  createdAt: string;
}

/**
 * Extension settings
 */
export interface ExtensionSettings {
  apiKey?: string;
  apiBaseUrl: string;
  autoSync: boolean;
  optimizeImages: boolean;
  debugMode: boolean;
}

/**
 * API response types
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PropertySyncResponse {
  buildingId: number;
  suiteIds: number[];
  imageIds: number[];
  embeddingsGenerated: boolean;
}

/**
 * Validation result
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

export interface ValidationWarning {
  field: string;
  message: string;
  value?: any;
}

/**
 * Storage keys for Chrome storage
 */
export const STORAGE_KEYS = {
  SETTINGS: 'extension_settings',
  CAPTURED_PROPERTIES: 'captured_properties',
  SYNC_QUEUE: 'sync_queue',
  CURRENT_SESSION: 'current_session',
  SYNC_HISTORY: 'sync_history',
} as const;

/**
 * Message types for communication between extension components
 */
export enum MessageType {
  // Content script → Background
  PROPERTY_CAPTURED = 'property_captured',
  REQUEST_SYNC = 'request_sync',

  // Background → Content script
  SYNC_STARTED = 'sync_started',
  SYNC_COMPLETED = 'sync_completed',
  SYNC_FAILED = 'sync_failed',

  // Popup ↔ Background
  GET_STATUS = 'get_status',
  GET_SETTINGS = 'get_settings',
  UPDATE_SETTINGS = 'update_settings',
  CLEAR_DATA = 'clear_data',
  EXPORT_DATA = 'export_data',
  MANUAL_SYNC = 'manual_sync',
}

export interface Message<T = any> {
  type: MessageType;
  payload?: T;
  requestId?: string;
}

export interface StatusResponse {
  capturedCount: number;
  syncQueueLength: number;
  lastSyncAt?: string;
  currentSession?: CaptureSession;
  syncing: boolean;
}
