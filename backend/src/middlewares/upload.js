import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { ensureUploadDirs, eventsUploadDir } from '../lib/uploads.js';
import { AppError } from '../utils/app-error.js';

export const MAX_POSTER_BYTES = 2 * 1024 * 1024;

const ALLOWED_TYPES = new Map([
    ['image/jpeg', '.jpg'],
    ['image/png', '.png'],
    ['image/webp', '.webp'],
]);

ensureUploadDirs();

const storage = multer.diskStorage({
    destination: (_req, _file, callback) => {
        try {
            ensureUploadDirs();
            callback(null, eventsUploadDir);
        }
        catch (error) {
            callback(error);
        }
    },
    filename: (_req, file, callback) => {
        const extension = ALLOWED_TYPES.get(file.mimetype) ?? '.img';
        callback(null, `${Date.now()}-${randomUUID().slice(0, 8)}${extension}`);
    },
});

export const posterUpload = multer({
    storage,
    limits: { fileSize: MAX_POSTER_BYTES, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!ALLOWED_TYPES.has(file.mimetype)) {
            callback(new AppError('INVALID_POSTER_TYPE', 'Poster harus berupa gambar JPG, PNG, atau WebP', 400));
            return;
        }
        callback(null, true);
    },
});
