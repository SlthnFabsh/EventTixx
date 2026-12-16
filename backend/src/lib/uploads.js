import { mkdirSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const uploadsRoot = fileURLToPath(new URL('../../uploads', import.meta.url));
export const eventsUploadDir = join(uploadsRoot, 'events');

const LOCAL_POSTER_PATTERN = /^\/uploads\/events\/([A-Za-z0-9][A-Za-z0-9._-]*)$/;

export const ensureUploadDirs = () => {
    mkdirSync(eventsUploadDir, { recursive: true });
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
