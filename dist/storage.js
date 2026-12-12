let connection;

// Keep the full scans out of collection searches and grid rendering.
function summary(record, thumbnail) {
  const { front, back, scanText, ...metadata } = record;
  return { ...metadata, thumbnail };
}

function db() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const r = indexedDB.open('cardroom-archive', 2);
      r.onupgradeneeded = (event) => {
        const database = r.result;
        const cards =
          event.oldVersion === 0
            ? database.createObjectStore('cards', { keyPath: 'id' })
            : r.transaction.objectStore('cards');
        const index = database.createObjectStore('summaries', { keyPath: 'id' });
        if (event.oldVersion === 1) {
          const scan = cards.openCursor();
          scan.onsuccess = () => {
            const cursor = scan.result;
            if (!cursor) return;
            index.put(summary(cursor.value, cursor.value.front));
            cursor.continue();
          };
        }
      };
      r.onsuccess = () => {
        const database = r.result;
        database.onversionchange = () => {
          database.close();
          connection = null;
        };
        resolve(database);
      };
      r.onerror = () => {
        connection = null;
        reject(r.error);
      };
    });
  return connection;
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function all() {
  const database = await db();
  const list = await result(database.transaction('summaries').objectStore('summaries').getAll());
  return list.sort((a, b) => b.created.localeCompare(a.created));
}
export async function getCard(id) {
  const database = await db();
  return result(database.transaction('cards').objectStore('cards').get(id));
}

async function change(operation) {
  const c = await db();
  return new Promise((resolve, reject) => {
    const t = c.transaction(['cards', 'summaries'], 'readwrite');
    t.oncomplete = () => resolve();
    t.onabort = () => reject(t.error || new Error('Archive write failed'));
    try {
      operation(t.objectStore('cards'), t.objectStore('summaries'));
    } catch (error) {
      t.abort();
      reject(error);
    }
  });
}
export function saveCard(card, thumbnail) {
  return change((cards, index) => {
    cards.put(card);
    index.put(summary(card, thumbnail));
  });
}
export function deleteCard(id) {
  return change((cards, index) => {
    cards.delete(id);
    index.delete(id);
  });
}
export async function restoreUnique(records, thumbnails) {
  let added = 0;
  await change((cards, index) => {
    for (const card of records) {
      const q = cards.getKey(card.id);
      q.onsuccess = () => {
        if (q.result !== undefined) return;
        cards.add(card);
        index.add(summary(card, thumbnails.get(card.id)));
        added++;
      };
    }
  });
  return added;
}

export async function backupBlob() {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('cards');
    const cursor = tx.objectStore('cards').openCursor();
    const parts = ['{"format":"cardroom-backup","version":1,"cards":['];
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) return;
      if (parts.length > 1) parts.push(',');
      parts.push(new Blob([JSON.stringify(item.value)]));
      item.continue();
    };
    tx.oncomplete = () => resolve(new Blob([...parts, ']}'], { type: 'application/json' }));
    tx.onabort = () => reject(tx.error);
  });
}
