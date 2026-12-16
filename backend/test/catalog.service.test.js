import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EventStatus } from '@prisma/client';
import { formatPublicEvent, getPublicSaleState, getTicketSaleState, } from '../src/services/catalog.service.js';
const category = {
    id: 'category-id',
    name: 'Regular',
    description: null,
    price: 250_000,
    maxPerOrder: 4,
    saleStartAt: new Date('2026-11-01T00:00:00.000Z'),
    saleEndAt: new Date('2026-12-01T00:00:00.000Z'),
    quota: 10,
    sold: 4,
    reserved: 2,
};
test('ticket sale state respects the sale window and remaining quota', () => {
    assert.equal(getTicketSaleState(category, new Date('2026-10-31T23:59:59.000Z')), 'UPCOMING');
    assert.equal(getTicketSaleState(category, new Date('2026-11-15T00:00:00.000Z')), 'ON_SALE');
    assert.equal(getTicketSaleState({ ...category, reserved: 6 }, new Date('2026-11-15T00:00:00.000Z')), 'SOLD_OUT');
    assert.equal(getTicketSaleState(category, new Date('2026-12-01T00:00:00.000Z')), 'CLOSED');
});
test('ongoing events keep categories closed for public sale', () => {
    const now = new Date('2026-11-15T00:00:00.000Z');
    assert.equal(getPublicSaleState(category, EventStatus.PUBLISHED, now), 'ON_SALE');
    assert.equal(getPublicSaleState(category, EventStatus.ONGOING, now), 'CLOSED');
});
test('public event formatter excludes internal event and inventory fields', () => {
    const formatted = formatPublicEvent({
        id: 'event-id',
        title: 'Event',
        slug: 'event',
        description: null,
        posterUrl: null,
        venueName: 'Venue',
        venueAddress: null,
        city: 'Jakarta',
        startAt: new Date('2027-01-01T00:00:00.000Z'),
        endAt: null,
        status: EventStatus.PUBLISHED,
        categories: [category],
    }, new Date('2026-11-15T00:00:00.000Z'));
    assert.deepEqual(Object.keys(formatted).sort(), [
        'categories',
        'city',
        'description',
        'endAt',
        'id',
        'posterUrl',
        'slug',
        'startAt',
        'status',
        'title',
        'venueAddress',
        'venueName',
    ]);
    const firstCategory = formatted.categories[0];
    assert.ok(firstCategory);
    assert.equal(firstCategory.available, 4);
    assert.equal(firstCategory.saleState, 'ON_SALE');
    assert.equal('sold' in firstCategory, false);
    assert.equal('reserved' in firstCategory, false);
});
test('public event formatter closes sale state for ongoing events', () => {
    const formatted = formatPublicEvent({
        id: 'event-id',
        title: 'Event',
        slug: 'event',
        description: null,
        posterUrl: null,
        venueName: 'Venue',
        venueAddress: null,
        city: 'Jakarta',
        startAt: new Date('2027-01-01T00:00:00.000Z'),
        endAt: new Date('2027-01-01T04:00:00.000Z'),
        status: EventStatus.ONGOING,
        categories: [category],
    }, new Date('2026-11-15T00:00:00.000Z'));
    assert.equal(formatted.status, EventStatus.ONGOING);
    assert.equal(formatted.categories[0].saleState, 'CLOSED');
});
