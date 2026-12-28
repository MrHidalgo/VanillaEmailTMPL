import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);
export const SRC = path.join(ROOT, 'src');
export const DIST = path.join(ROOT, 'dist');
export const EMAILS = path.join(SRC, 'emails');
export const IMAGES = path.join(SRC, 'images');

/** Reads src/<file>. Not cached: the preview must see every edit. */
export const readData = (file) =>
  JSON.parse(readFileSync(path.join(SRC, file), 'utf-8'));
