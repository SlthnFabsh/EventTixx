import assert from 'node:assert/strict';
import { access, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { eventsUploadDir, isLocalPosterPath, removeLocalPoster } from '../src/lib/uploads.js';
import { createEventSchema, updateEventSchema } from '../src/modules/events/events.schemas.js';

const baseEvent = {
    title: 'Konser Uji',
    venueName: 'Venue Uji',
    city: 'Jakarta',
    startAt: '2027-01-01T10:00:00.000Z',
    endAt: '2027-01-01T14:00:00.000Z',
};

test('create event accepts local poster path and http poster url', () => {
    assert.equal(
        createEventSchema.parse({ ...baseEvent, posterUrl: '/uploads/events/123-abcd.png' }).posterUrl,
        '/uploads/events/123-abcd.png',
    );
    assert.equal(
        createEventSchema.parse({ ...baseEvent, posterUrl: 'https://cdn.example.com/poster.jpg' }).posterUrl,
        'https://cdn.example.com/poster.jpg',
    );
});

test('event poster schema rejects traversal and unsupported schemes', () => {
    for (const posterUrl of ['/uploads/events/../secret.png', '/etc/passwd', 'javascript:alert(1)', 'uploads/events/a.png']) {
        assert.throws(() => createEventSchema.parse({ ...baseEvent, posterUrl }), /Poster harus/);
    }
});

test('update event accepts removing poster with null', () => {
    const parsed = updateEventSchema.parse({ posterUrl: null });
    assert.equal(parsed.posterUrl, null);
});

test('local poster helper only matches files inside uploads/events', () => {
    assert.equal(isLocalPosterPath('/uploads/events/123-abcd.png'), true);
    assert.equal(isLocalPosterPath('/uploads/events/..'), false);
    assert.equal(isLocalPosterPath('/uploads/events/../other.png'), false);
    assert.equal(isLocalPosterPath('https://example.com/a.png'), false);
});

test('removeLocalPoster deletes only local poster files', async () => {
    await mkdir(eventsUploadDir, { recursive: true });
    const filename = `test-${Date.now()}-poster.png`;
    const filePath = join(eventsUploadDir, filename);
    await writeFile(filePath, Buffer.from('test'));
    await removeLocalPoster(`/uploads/events/${filename}`);
    await assert.rejects(access(filePath));
});
