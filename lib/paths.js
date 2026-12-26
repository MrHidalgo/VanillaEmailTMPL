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
