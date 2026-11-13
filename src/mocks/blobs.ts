/**
 * File bytes for the mock backend. IndexedDB holds uploads (localStorage is ~5 MB, uploads go to
 * 25 MB); tests and browsers without IndexedDB fall back to memory. Seed files have `seed:` keys
 * and are generated on demand, so the seed stays tiny.
 */
const memory = new Map<string, Blob>();
const DB_NAME = 'taskflow-files';
const STORE = 'blobs';

let dbPromise: Promise<IDBDatabase | null> | null = null;
function idb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbPromise ??= new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null); // private mode etc.: memory only
  });
  return dbPromise;
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  return idb().then(
    (db) =>
      db &&
      new Promise<T | undefined>((resolve) => {
        const req = run(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(undefined);
      }),
  ) as Promise<T | undefined>;
}

export async function putBlob(key: string, blob: Blob) {
  memory.set(key, blob);
  await tx('readwrite', (s) => s.put(blob, key));
}

export async function getBlob(key: string): Promise<Blob | undefined> {
  if (key.startsWith('seed:')) return seedBlob(key.slice(5));
  return memory.get(key) ?? (await tx<Blob>('readonly', (s) => s.get(key)));
}

export async function clearBlobs() {
  memory.clear();
  await tx('readwrite', (s) => s.clear());
}

/** `seed:<mime>|<name>` → plausible content for previews. */
function seedBlob(spec: string): Blob {
  const [mime = 'text/plain', name = 'file'] = spec.split('|');
  if (mime === 'image/svg+xml') {
    const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 60%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360} 70% 45%)"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><rect x="60" y="60" width="680" height="380" rx="24" fill="white" opacity=".9"/><rect x="100" y="110" width="300" height="24" rx="12" fill="hsl(${hue} 30% 80%)"/><rect x="100" y="160" width="600" height="14" rx="7" fill="#e5e7eb"/><rect x="100" y="190" width="520" height="14" rx="7" fill="#e5e7eb"/><rect x="100" y="250" width="180" height="140" rx="12" fill="hsl(${hue} 60% 92%)"/><rect x="310" y="250" width="180" height="140" rx="12" fill="hsl(${hue} 60% 92%)"/><rect x="520" y="250" width="180" height="140" rx="12" fill="hsl(${hue} 60% 92%)"/><text x="400" y="475" font-family="sans-serif" font-size="18" fill="white" text-anchor="middle">${name.replace(/[<&>]/g, '')}</text></svg>`;
    return new Blob([svg], { type: mime });
  }
  if (mime === 'text/csv') {
    const rows = [
      'week,signups,activated,churned',
      ...Array.from(
        { length: 12 },
        (_, i) => `2026-W${30 + i},${120 + i * 9},${80 + i * 7},${5 + (i % 4)}`,
      ),
    ];
    return new Blob([rows.join('\n')], { type: mime });
  }
  if (mime === 'application/pdf') return new Blob([minimalPdf(name)], { type: mime });
  if (mime === 'text/plain')
    return new Blob(
      [
        `${name}\n\nMeeting notes\n- Agreed scope for the next milestone\n- Owners assigned for open risks\n- Follow-up review next week\n`,
      ],
      { type: mime },
    );
  // Office/zip placeholders: right type and name, not real documents (demo data)
  return new Blob([`Demo placeholder for ${name}`], { type: mime });
}

/** One-page PDF with a title line (valid enough for browser PDF viewers). */
function minimalPdf(title: string) {
  const text = title.replace(/[()\\]/g, '');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${44 + text.length} >>\nstream\nBT /F1 20 Tf 72 720 Td (${text}) Tj ET\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let body = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${body}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
}
