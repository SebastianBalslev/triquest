// Databaseskema og migreringer. Ren funktion, så den kan testes uden en browser.
export const DB_NAME = 'triquest';
export const DB_VERSION = 2;

/**
 * Opgradér skemaet fra oldVersion til DB_VERSION. `db` er en IDBDatabase (eller en kompatibel attrap i tests).
 * Eksisterende stores røres ikke, så ingen data går tabt.
 *  v1: activities (keyPath id, index start), kv
 *  v2: streams (keyPath id) – dataserier adskilt fra aktivitetsoversigten
 */
export function upgradeSchema(db, oldVersion) {
  const applied = [];
  if (oldVersion < 1) {
    if (!db.objectStoreNames.contains('activities')) {
      const s = db.createObjectStore('activities', { keyPath: 'id' });
      s.createIndex('start', 'start');
    }
    if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    applied.push(1);
  }
  if (oldVersion < 2) {
    if (!db.objectStoreNames.contains('streams')) db.createObjectStore('streams', { keyPath: 'id' });
    applied.push(2);
  }
  return applied;
}
