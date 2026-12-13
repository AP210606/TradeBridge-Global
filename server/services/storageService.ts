import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';

const PUBLIC_UPLOAD_DIR = path.resolve(process.cwd(), 'storage', 'public');
const PRIVATE_UPLOAD_DIR = path.resolve(process.cwd(), 'storage', 'private');

for (const dir of [PUBLIC_UPLOAD_DIR, PRIVATE_UPLOAD_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
  'text/csv',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

function makeMulter(baseDir: string) {
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, baseDir),
      filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
        const safeName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
        cb(null, safeName);
      },
    }),
    limits: {
      fileSize: 8 * 1024 * 1024, // 8MB max
    },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, CSV, TXT, XLSX.'));
      }
    },
  });
}

export const uploadPublic = makeMulter(PUBLIC_UPLOAD_DIR);
export const uploadPrivate = makeMulter(PRIVATE_UPLOAD_DIR);

export function resolveSafeStoragePath(scope: 'public' | 'private', filename: string): string | null {
  const baseDir = scope === 'public' ? PUBLIC_UPLOAD_DIR : PRIVATE_UPLOAD_DIR;
  const cleanName = path.basename(filename);
  const resolved = path.resolve(baseDir, cleanName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}
