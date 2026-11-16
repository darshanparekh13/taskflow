/** File rules shared by the UI (pre-checks) and the mock backend (enforcement) – rule 11. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const ALLOWED_EXACT = new Set([
  'application/pdf',
  'application/zip',
  'application/x-zip-compressed',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const ACCEPT_ATTR = [
  'image/*',
  ...ALLOWED_EXACT,
  '.csv',
  '.txt',
  '.zip',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
].join(',');

export const isAllowedType = (mime: string) => mime.startsWith('image/') || ALLOWED_EXACT.has(mime);

/** Returns an error message, or null when the file may be uploaded. */
export function checkFile(f: { size: number; type: string }): string | null {
  if (f.size > MAX_FILE_BYTES)
    return `Files must be 25 MB or smaller (this one is ${formatBytes(f.size)})`;
  if (!isAllowedType(f.type)) return 'Allowed: images, PDF, Office documents, ZIP, TXT and CSV';
  return null;
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 ** 2).toFixed(1)} MB`;
}

export type FileKind = 'image' | 'pdf' | 'text' | 'sheet' | 'doc' | 'archive' | 'other';

export function fileKind(mime: string): FileKind {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'text/plain' || mime === 'text/csv') return 'text';
  if (mime.includes('sheet') || mime.includes('excel')) return 'sheet';
  if (mime.includes('word') || mime.includes('presentation') || mime.includes('powerpoint'))
    return 'doc';
  if (mime.includes('zip')) return 'archive';
  return 'other';
}

/** Hands a blob to the browser as a download. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
