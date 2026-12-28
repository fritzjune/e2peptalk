export const MAX_UPLOAD = 4 * 1024 * 1024;

const signatures: { ext: string; mime: string; test: (b: Uint8Array) => boolean }[] = [
  { ext: 'jpg', mime: 'image/jpeg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', mime: 'image/png', test: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v) },
  { ext: 'webp', mime: 'image/webp', test: (b) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP' },
  { ext: 'pdf', mime: 'application/pdf', test: (b) => String.fromCharCode(...b.slice(0, 5)) === '%PDF-' },
];

/** Trusts the file's bytes, not its name or the browser's declared type. */
export function detectFile(bytes: Uint8Array, kind: 'image' | 'pdf') {
  const found = signatures.find((s) => s.test(bytes));
  if (!found || (kind === 'pdf') !== (found.ext === 'pdf') || bytes.length > MAX_UPLOAD) return null;
  return found;
}
