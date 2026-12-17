import { randomUUID } from 'node:crypto';
import multer from 'multer';
import { ensureUploadDirs, eventsUploadDir, payoutProofExtension } from '../lib/uploads.js';
import { AppError } from '../utils/app-error.js';

export const MAX_POSTER_BYTES = 2 * 1024 * 1024;
export const MAX_PAYOUT_PROOF_BYTES = 5 * 1024 * 1024;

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

export const payoutProofUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PAYOUT_PROOF_BYTES, files: 1 },
    fileFilter: (_req, file, callback) => {
        if (!payoutProofExtension(file.mimetype)) {
            callback(new AppError('INVALID_PAYOUT_PROOF_TYPE', 'Bukti transfer harus berupa gambar JPG, PNG, atau WebP', 400));
            return;
        }
        callback(null, true);
    },
});

export const isValidPayoutProofImage = (file) => {
    const buffer = file?.buffer;
    if (!Buffer.isBuffer(buffer)) {
        return false;
    }
    if (file.mimetype === 'image/jpeg') {
        return buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff;
    }
    if (file.mimetype === 'image/png') {
        return buffer.length >= 8 &&
            buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }
    return file.mimetype === 'image/webp' &&
        buffer.length >= 12 &&
        buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP';
};
