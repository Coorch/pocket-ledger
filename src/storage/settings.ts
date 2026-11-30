import { generateId } from '../domain/id';
import type { SyncSettings } from '../types/ledger';

const DEVICE_KEY = 'pocket-ledger-device-id';
const SETTINGS_KEY = 'pocket-ledger-sync-settings';
export const defaultSyncSettings: SyncSettings = { mode: 'none', githubToken: '', gistId: '', lanServerUrl: 'http://localhost:8787', lanSecret: '', lastSyncedAt: null, lastSyncSummary: null };

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = generateId(); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
export function getSyncSettings(): SyncSettings {
  try { return { ...defaultSyncSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<SyncSettings> }; }
  catch { return { ...defaultSyncSettings }; }
}
export function saveSyncSettings(settings: SyncSettings): void { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); }
