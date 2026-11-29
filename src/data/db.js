// Tynd IndexedDB-indpakning. Alt gemmes lokalt i browseren.
const DB_NAME = 'triquest';
const DB_VERSION = 1;
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('activities')) {
          const s = db.createObjectStore('activities', { keyPath: 'id' });
          s.createIndex('start', 'start');
        }
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const result = fn(s);
    t.oncomplete = () => resolve(result?.result ?? result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const db = {
  getAllActivities: () => tx('activities', 'readonly', (s) => s.getAll()),
  putActivities: (list) => tx('activities', 'readwrite', (s) => { list.forEach((a) => s.put(a)); return list.length; }),
  deleteActivities: (ids) => tx('activities', 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  clearActivities: () => tx('activities', 'readwrite', (s) => s.clear()),
  get: (key) => tx('kv', 'readonly', (s) => s.get(key)),
  set: (key, value) => tx('kv', 'readwrite', (s) => s.put(value, key)),
  async resetAll() {
    await tx('activities', 'readwrite', (s) => s.clear());
    await tx('kv', 'readwrite', (s) => s.clear());
  },
};
