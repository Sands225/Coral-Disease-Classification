import { analyzeUpload, saveUpload } from './api';

export interface OfflineUploadItem {
  id?: number;
  file: Blob;
  filename: string;
  latitude?: number;
  longitude?: number;
  location_name: string;
  site_name?: string;
  depth_m?: number;
  captured_at?: string;
  queued_at: string;
}

const DB_NAME = 'coral-bhd-offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_uploads';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineUpload(
  item: Omit<OfflineUploadItem, 'id' | 'queued_at'>
): Promise<number> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.add({ ...item, queued_at: new Date().toISOString() });
    req.onsuccess = () => resolve(Number(req.result));
    req.onerror = () => reject(req.error);
  });
}

export async function listOfflineUploads(): Promise<OfflineUploadItem[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as OfflineUploadItem[]);
    req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineUpload(id: number): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function syncOfflineUploads(): Promise<{ synced: number; failed: number }> {
  const items = await listOfflineUploads();
  let synced = 0;
  let failed = 0;

  for (const item of items) {
    if (item.id === undefined) continue;
    try {
      const formData = new FormData();
      formData.append('file', item.file, item.filename);
      formData.append('location_name', item.location_name);
      if (item.latitude !== undefined) formData.append('latitude', String(item.latitude));
      if (item.longitude !== undefined) formData.append('longitude', String(item.longitude));
      if (item.site_name) formData.append('site_name', item.site_name);
      if (item.depth_m !== undefined) formData.append('depth_m', String(item.depth_m));
      if (item.captured_at) formData.append('captured_at', item.captured_at);

      const analyzed = await analyzeUpload(formData);
      await saveUpload(analyzed.id, {
        site_name: item.site_name,
        location_name: item.location_name,
        depth_m: item.depth_m,
        latitude: item.latitude,
        longitude: item.longitude,
        captured_at: item.captured_at,
      });
      await removeOfflineUpload(item.id);
      synced += 1;
    } catch {
      failed += 1;
    }
  }

  return { synced, failed };
}
