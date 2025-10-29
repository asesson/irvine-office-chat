/**
 * Background Service Worker
 * Handles messages from content script and manages data sync
 */

import { CapturedProperty, MessageType, Message, STORAGE_KEYS } from '../shared/types';

console.log('[Background] Service worker initialized');

/**
 * Listen for messages from content script
 */
chrome.runtime.onMessage.addListener((message: Message, sender, sendResponse) => {
  console.log('[Background] Message received:', message.type);

  if (message.type === MessageType.PROPERTY_CAPTURED) {
    handlePropertyCaptured(message.payload as CapturedProperty)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error('[Background] Error handling property:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep channel open for async response
  }

  if (message.type === MessageType.REQUEST_SYNC) {
    handleManualSync()
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error('[Background] Error syncing:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  return false;
});

/**
 * Handle property captured from content script
 */
async function handlePropertyCaptured(property: CapturedProperty) {
  console.log('[Background] Handling captured property:', property.building.name);

  // Get current captured properties from storage
  const result = await chrome.storage.local.get(STORAGE_KEYS.CAPTURED_PROPERTIES);
  const captured: CapturedProperty[] = result[STORAGE_KEYS.CAPTURED_PROPERTIES] || [];

  // Add new property
  captured.push(property);

  // Save back to storage
  await chrome.storage.local.set({
    [STORAGE_KEYS.CAPTURED_PROPERTIES]: captured,
  });

  console.log('[Background] Property saved to storage. Total:', captured.length);

  // Check if auto-sync is enabled
  const settingsResult = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const settings = settingsResult[STORAGE_KEYS.SETTINGS] || { autoSync: true };

  if (settings.autoSync) {
    console.log('[Background] Auto-sync enabled, syncing property...');
    await syncProperty(property);
  } else {
    console.log('[Background] Auto-sync disabled, property queued');
  }
}

/**
 * Sync a single property to backend
 */
async function syncProperty(property: CapturedProperty): Promise<void> {
  console.log('[Background] Syncing property:', property.building.name);

  // Get settings for API key
  const settingsResult = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
  const settings = settingsResult[STORAGE_KEYS.SETTINGS];

  if (!settings || !settings.apiKey) {
    throw new Error('API key not configured');
  }

  const apiBaseUrl = settings.apiBaseUrl || 'http://localhost:3000';

  // Call backend API
  const response = await fetch(`${apiBaseUrl}/api/extension/properties`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': settings.apiKey,
    },
    body: JSON.stringify(property),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to sync property');
  }

  const result = await response.json();
  console.log('[Background] Property synced successfully:', result.data);

  // Update sync history
  const historyResult = await chrome.storage.local.get(STORAGE_KEYS.SYNC_HISTORY);
  const history = historyResult[STORAGE_KEYS.SYNC_HISTORY] || [];

  history.push({
    property: property.building.name,
    syncedAt: new Date().toISOString(),
    buildingId: result.data.buildingId,
    suiteCount: result.data.suiteIds.length,
  });

  await chrome.storage.local.set({
    [STORAGE_KEYS.SYNC_HISTORY]: history.slice(-50), // Keep last 50
  });
}

/**
 * Manual sync all queued properties
 */
async function handleManualSync() {
  console.log('[Background] Manual sync triggered');

  const result = await chrome.storage.local.get(STORAGE_KEYS.CAPTURED_PROPERTIES);
  const captured: CapturedProperty[] = result[STORAGE_KEYS.CAPTURED_PROPERTIES] || [];

  if (captured.length === 0) {
    console.log('[Background] No properties to sync');
    return;
  }

  console.log(`[Background] Syncing ${captured.length} properties...`);

  let synced = 0;
  let failed = 0;

  for (const property of captured) {
    try {
      await syncProperty(property);
      synced++;
    } catch (error) {
      console.error('[Background] Failed to sync property:', error);
      failed++;
    }
  }

  console.log(`[Background] Sync complete. Synced: ${synced}, Failed: ${failed}`);

  // Clear synced properties
  if (synced > 0) {
    await chrome.storage.local.set({
      [STORAGE_KEYS.CAPTURED_PROPERTIES]: [],
    });
  }
}

/**
 * Handle extension installation
 */
chrome.runtime.onInstalled.addListener((details) => {
  console.log('[Background] Extension installed:', details.reason);

  if (details.reason === 'install') {
    // Set default settings
    chrome.storage.local.set({
      [STORAGE_KEYS.SETTINGS]: {
        apiKey: '',
        apiBaseUrl: 'http://localhost:3000',
        autoSync: true,
        optimizeImages: true,
        debugMode: false,
      },
      [STORAGE_KEYS.CAPTURED_PROPERTIES]: [],
      [STORAGE_KEYS.SYNC_HISTORY]: [],
    });

    console.log('[Background] Default settings initialized');
  }
});

/**
 * Keep service worker alive
 */
chrome.alarms.create('keep-alive', { periodInMinutes: 1 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'keep-alive') {
    // Just a ping to keep service worker alive
  }
});

console.log('[Background] Service worker ready');
