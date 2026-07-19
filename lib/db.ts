const DB_NAME = 'pdf-creator-db';
const DB_VERSION = 2;
const STATE_STORE = 'state-store';
const PHOTOS_STORE = 'photos-store';

export interface SavedState {
  companyName: string;
  subtitle: string;
  layout: string;
  showIndexing: boolean;
  details: Record<string, string>;
  photoIds: string[];
  startIndex?: number;
  brightness?: number;
  headerInside?: boolean;
  seriesSize?: number;
  seriesAlign?: 'left' | 'center' | 'right';
  textSize?: number;
}

export interface SavedPhoto {
  id: string;
  file: Blob;
  name: string;
  type: string;
}

function initDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('IndexedDB is only available in the browser'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STATE_STORE)) {
        db.createObjectStore(STATE_STORE);
      }
      if (!db.objectStoreNames.contains(PHOTOS_STORE)) {
        db.createObjectStore(PHOTOS_STORE);
      }
    };
  });
}

// 1. Save and Load app metadata (fast, lightweight text-only state)
export async function saveStateToDB(state: SavedState): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STATE_STORE, 'readwrite');
      const store = transaction.objectStore(STATE_STORE);
      const request = store.put(state, 'current-state');
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Failed to save state to IndexedDB:', err);
  }
}

export async function loadStateFromDB(): Promise<SavedState | null> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STATE_STORE, 'readonly');
      const store = transaction.objectStore(STATE_STORE);
      const request = store.get('current-state');
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Failed to load state from IndexedDB:', err);
    return null;
  }
}

// 2. Save, Load, and Delete photos (heavy binary file operations - run only on upload/delete)
export async function savePhotoToDB(photo: SavedPhoto): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PHOTOS_STORE, 'readwrite');
      const store = transaction.objectStore(PHOTOS_STORE);
      const request = store.put(photo, photo.id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Failed to save photo to IndexedDB:', err);
  }
}

export async function loadPhotoFromDB(id: string): Promise<SavedPhoto | null> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PHOTOS_STORE, 'readonly');
      const store = transaction.objectStore(PHOTOS_STORE);
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error(`Failed to load photo ${id} from IndexedDB:`, err);
    return null;
  }
}

export async function deletePhotoFromDB(id: string): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(PHOTOS_STORE, 'readwrite');
      const store = transaction.objectStore(PHOTOS_STORE);
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error(`Failed to delete photo ${id} from IndexedDB:`, err);
  }
}

export async function clearStateFromDB(): Promise<void> {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STATE_STORE, PHOTOS_STORE], 'readwrite');
      const stateStore = transaction.objectStore(STATE_STORE);
      const photosStore = transaction.objectStore(PHOTOS_STORE);
      
      const r1 = stateStore.clear();
      const r2 = photosStore.clear();
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch (err) {
    console.error('Failed to clear state from IndexedDB:', err);
  }
}
