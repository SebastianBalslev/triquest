// Tynd IndexedDB-indpakning. Alt gemmes lokalt i browseren.
import { DB_NAME, DB_VERSION, upgradeSchema } from './schema.js';

let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => upgradeSchema(req.result, e.oldVersion);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Databasen er åben i en anden fane. Luk den og prøv igen.'));
    });
  }
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const result = fn(s);
    // fn returnerer enten en IDBRequest (læsning – giv dens resultat, også når det er undefined) eller en almindelig værdi.
    t.oncomplete = () => resolve(typeof IDBRequest !== 'undefined' && result instanceof IDBRequest ? result.result : result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export const db = {
  getAllActivities: () => tx('activities', 'readonly', (s) => s.getAll()),
  putActivities: (list) => tx('activities', 'readwrite', (s) => { list.forEach((a) => s.put(a)); return list.length; }),
  deleteActivities: (ids) => tx('activities', 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  clearActivities: () => tx('activities', 'readwrite', (s) => s.clear()),
  getStream: (id) => tx('streams', 'readonly', (s) => s.get(id)),
  getAllStreams: () => tx('streams', 'readonly', (s) => s.getAll()),
  getStreamIds: () => tx('streams', 'readonly', (s) => s.getAllKeys()),
  putStreams: (list) => tx('streams', 'readwrite', (s) => { list.forEach((x) => s.put(x)); return list.length; }),
  deleteStreams: (ids) => tx('streams', 'readwrite', (s) => { ids.forEach((id) => s.delete(id)); }),
  clearStreams: () => tx('streams', 'readwrite', (s) => s.clear()),
  get: (key) => tx('kv', 'readonly', (s) => s.get(key)),
  set: (key, value) => tx('kv', 'readwrite', (s) => s.put(value, key)),
  async resetAll() {
    await tx('activities', 'readwrite', (s) => s.clear());
    await tx('streams', 'readwrite', (s) => s.clear());
    await tx('kv', 'readwrite', (s) => s.clear());
  },
};
