import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../utils/app-error.js';

export const uploadsRoot = fileURLToPath(new URL('../../uploads', import.meta.url));
export const eventsUploadDir = join(uploadsRoot, 'events');
export const payoutProofUploadDir = join(
    fileURLToPath(new URL('../../private-uploads', import.meta.url)),
    'payout-proofs',
);

const LOCAL_POSTER_PATTERN = /^\/uploads\/events\/([A-Za-z0-9][A-Za-z0-9._-]*)$/;
const PAYOUT_PROOF_FILENAME_PATTERN = /^\d+-[0-9a-f]{8}\.(jpg|png|webp)$/;
const PAYOUT_PROOF_EXTENSIONS = new Map([
    ['image/jpeg', '.jpg'],
    ['image/png', '.png'],
    ['image/webp', '.webp'],
]);

export const ensureUploadDirs = () => {
    mkdirSync(eventsUploadDir, { recursive: true });
    mkdirSync(payoutProofUploadDir, { recursive: true, mode: 0o700 });
};

export const payoutProofExtension = (mimetype) => PAYOUT_PROOF_EXTENSIONS.get(mimetype);

export const savePayoutProof = async (file) => {
    const extension = payoutProofExtension(file?.mimetype);
    if (!extension || !Buffer.isBuffer(file.buffer)) {
        throw new AppError('INVALID_PAYOUT_PROOF', 'Foto bukti transfer tidak valid', 400);
    }

    const filename = `${Date.now()}-${randomUUID().slice(0, 8)}${extension}`;
    ensureUploadDirs();
    await writeFile(join(payoutProofUploadDir, filename), file.buffer, { flag: 'wx' });
    return filename;
};

export const resolvePayoutProofPath = (filename) => {
    if (typeof filename !== 'string' ||
        basename(filename) !== filename ||
        !PAYOUT_PROOF_FILENAME_PATTERN.test(filename)) {
        return null;
    }
    return join(payoutProofUploadDir, filename);
};

export const removePayoutProof = async (filename) => {
    const filePath = resolvePayoutProofPath(filename);
    if (!filePath) {
        return;
    }
    try {
        await unlink(filePath);
    }
    catch (error) {
        if (error?.code !== 'ENOENT') {
            console.error('Gagal menghapus bukti transfer:', error instanceof Error ? error.message : String(error));
        }
    }
};

export const isLocalPosterPath = (value) => {
    if (typeof value !== 'string') {
        return false;
    }
    const match = value.match(LOCAL_POSTER_PATTERN);
    return Boolean(match && !match[1].includes('..'));
};

export const removeLocalPoster = async (posterUrl) => {
    if (!isLocalPosterPath(posterUrl)) {
        return;
    }
    const filename = basename(posterUrl.slice('/uploads/events/'.length));
    if (!filename || filename.includes('..')) {
        return;
    }
    try {
        await unlink(join(eventsUploadDir, filename));
    }
    catch (error) {
        if (error?.code !== 'ENOENT') {
            console.error('Gagal menghapus poster lokal:', error instanceof Error ? error.message : String(error));
        }
    }
};
