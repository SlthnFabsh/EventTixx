import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { relative } from 'node:path';
import { test } from 'node:test';
import {
    payoutProofUploadDir,
    removePayoutProof,
    resolvePayoutProofPath,
    savePayoutProof,
    uploadsRoot,
} from '../src/lib/uploads.js';
import { isValidPayoutProofImage } from '../src/middlewares/upload.js';

test('payout proof accepts supported image signatures', () => {
    assert.equal(isValidPayoutProofImage({
        mimetype: 'image/jpeg',
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
    }), true);
    assert.equal(isValidPayoutProofImage({
        mimetype: 'image/png',
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    }), true);
    assert.equal(isValidPayoutProofImage({
        mimetype: 'image/webp',
        buffer: Buffer.from('RIFF0000WEBP', 'ascii'),
    }), true);
});

test('payout proof rejects mismatched image data and unsupported types', () => {
    assert.equal(isValidPayoutProofImage({
        mimetype: 'image/png',
        buffer: Buffer.from('not a png'),
    }), false);
    assert.equal(isValidPayoutProofImage({
        mimetype: 'image/gif',
        buffer: Buffer.from('GIF89a'),
    }), false);
});

test('payout proof files are stored outside public uploads and can be removed', async () => {
    const buffer = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const filename = await savePayoutProof({ mimetype: 'image/jpeg', buffer });
    const filePath = resolvePayoutProofPath(filename);
    try {
        assert.ok(filePath);
        assert.equal(filePath.startsWith(payoutProofUploadDir), true);
        assert.equal(relative(uploadsRoot, filePath).startsWith('..'), true);
        assert.deepEqual(await readFile(filePath), buffer);
    }
    finally {
        await removePayoutProof(filename);
    }
});
