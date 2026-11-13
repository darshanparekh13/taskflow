import { checkFile, fileKind, formatBytes, MAX_FILE_BYTES } from './files';

describe('file rules (rule 11)', () => {
  it('enforces 25 MB and allowed types', () => {
    expect(checkFile({ size: 10, type: 'image/png' })).toBeNull();
    expect(checkFile({ size: 10, type: 'text/csv' })).toBeNull();
    expect(checkFile({ size: MAX_FILE_BYTES, type: 'application/pdf' })).toBeNull();
    expect(checkFile({ size: MAX_FILE_BYTES + 1, type: 'application/pdf' })).toMatch(/25 MB/);
    expect(checkFile({ size: 10, type: 'application/x-msdownload' })).toMatch(/Allowed/);
    expect(checkFile({ size: 10, type: 'video/mp4' })).toMatch(/Allowed/);
  });

  it('formats sizes and classifies kinds', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
    expect(fileKind('image/svg+xml')).toBe('image');
    expect(fileKind('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(
      'sheet',
    );
    expect(fileKind('application/zip')).toBe('archive');
  });
});
