import { STORAGE_KEYS } from '../shared/types';

// Load and display current stats
async function loadStats() {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.CAPTURED_PROPERTIES,
    STORAGE_KEYS.SYNC_HISTORY,
    STORAGE_KEYS.SETTINGS,
  ]);

  const captured = result[STORAGE_KEYS.CAPTURED_PROPERTIES] || [];
  const syncHistory = result[STORAGE_KEYS.SYNC_HISTORY] || [];
  const settings = result[STORAGE_KEYS.SETTINGS] || {};

  // Update UI
  document.getElementById('captured-count')!.textContent = captured.length.toString();
  document.getElementById('synced-count')!.textContent = syncHistory.length.toString();
  document.getElementById('status')!.textContent =
    captured.length > 0 ? `${captured.length} properties ready to sync` : 'Ready to capture';

  // Load settings
  (document.getElementById('api-key') as HTMLInputElement).value = settings.apiKey || '';
  (document.getElementById('api-url') as HTMLInputElement).value =
    settings.apiBaseUrl || 'http://localhost:3000';
  (document.getElementById('auto-sync') as HTMLInputElement).checked =
    settings.autoSync !== false;
}

// Save settings
document.getElementById('save-settings')!.addEventListener('click', async () => {
  const apiKey = (document.getElementById('api-key') as HTMLInputElement).value;
  const apiBaseUrl = (document.getElementById('api-url') as HTMLInputElement).value;
  const autoSync = (document.getElementById('auto-sync') as HTMLInputElement).checked;

  await chrome.storage.local.set({
    [STORAGE_KEYS.SETTINGS]: {
      apiKey,
      apiBaseUrl,
      autoSync,
      optimizeImages: true,
      debugMode: false,
    },
  });

  showMessage('Settings saved!', 'success');
});

// Sync now
document.getElementById('sync-now')!.addEventListener('click', async () => {
  const button = document.getElementById('sync-now') as HTMLButtonElement;
  button.disabled = true;
  button.textContent = '⏳ Syncing...';

  try {
    await chrome.runtime.sendMessage({ type: 'REQUEST_SYNC' });
    await loadStats();
    showMessage('Sync completed!', 'success');
  } catch (error) {
    showMessage('Sync failed: ' + (error as Error).message, 'error');
  } finally {
    button.disabled = false;
    button.textContent = '🔄 Sync Now';
  }
});

// Clear data
document.getElementById('clear-data')!.addEventListener('click', async () => {
  if (confirm('Clear all captured data? This cannot be undone.')) {
    await chrome.storage.local.set({
      [STORAGE_KEYS.CAPTURED_PROPERTIES]: [],
    });
    await loadStats();
    showMessage('Data cleared', 'success');
  }
});

function showMessage(text: string, type: 'success' | 'error') {
  const messageEl = document.getElementById('message')!;
  messageEl.textContent = text;
  messageEl.className = type;
  setTimeout(() => {
    messageEl.textContent = '';
  }, 3000);
}

// Initialize
loadStats();
