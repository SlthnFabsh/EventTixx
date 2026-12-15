import 'dotenv/config'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const API = process.env.API_URL?.replace(/\/+$/, '') || 'http://localhost:5000'
const BASE = `${API}/api/v1`
const startedAt = new Date()
const stamp = Date.now()
const buyerEmail = `dryrun+${stamp}@example.com`
const title = `DRY RUN ${stamp}`
const cleanup = { organizerId: null, eventId: null, orderIds: [], payoutId: null, refundId: null, emails: [buyerEmail] }

const log = (step, message) => console.log(`[${step}] ${message}`)

async function api(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    const message = payload?.error?.message ?? JSON.stringify(payload)
    const error = new Error(`${method} ${path} -> ${response.status}: ${message}`)
    error.status = response.status
    throw error
  }
  return payload.data
}

function midtransSignature(orderId, statusCode, grossAmount) {
  const secret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY
  if (!secret) throw new Error('MIDTRANS_SIGNATURE_SECRET_KEY tidak tersedia')
  return crypto.createHash('sha512').update(orderId + statusCode + grossAmount + secret).digest('hex')
}

async function sendSettlementWebhook(midtransOrderId, grossAmount) {
  const gross = `${grossAmount}.00`
  return api('/payments/midtrans/notification', {
    method: 'POST',
    body: {
      order_id: midtransOrderId,
      status_code: '200',
      gross_amount: gross,
      signature_key: midtransSignature(midtransOrderId, '200', gross),
      transaction_status: 'settlement',
      fraud_status: 'accept',
      payment_type: 'bank_transfer',
      transaction_id: `dryrun-${midtransOrderId}`,
    },
  })
}

async function createPaidOrder({ managerToken, eventId, categoryId, label }) {
  const order = await api('/orders', {
    method: 'POST',
    body: {
      eventId,
      items: [{ ticketCategoryId: categoryId, quantity: 1 }],
      attendees: [{
        ticketCategoryId: categoryId,
        fullName: `Pembeli ${label}`,
        dateOfBirth: '1995-05-05',
        gender: 'MALE',
      }],
      buyer: {
        name: `Pembeli ${label}`,
        email: buyerEmail,
        phone: '081234567890',
      },
    },
  })
  cleanup.orderIds.push(order.orderCode)

  assert.equal(order.serviceFeeAmount, 0, 'service fee harus 0')
  assert.equal(order.localTaxAmount, 0, 'pajak lokal harus 0')
  assert.equal(order.protectionAmount, 0, 'proteksi harus 0')
  assert.equal(order.totalAmount, order.subtotal - order.discountAmount, 'total harus sama dengan subtotal setelah diskon')
  log(label, `order ${order.orderCode} total ${order.totalAmount}, fee 0`)

  try {
    const payment = await api(`/orders/${encodeURIComponent(order.orderCode)}/pay`, {
      method: 'POST',
      body: { accessToken: order.accessToken },
    })
    log(label, `Snap dibuat (${payment.midtransOrderId})`)
  } catch (cause) {
    log(label, `Snap gagal/kirim ulang (${cause.message}); lanjut lewat webhook`)
  }

  const row = await prisma.order.findUniqueOrThrow({ where: { orderCode: order.orderCode } })
  const payment = await prisma.payment.findFirstOrThrow({
    where: { orderId: row.id },
    orderBy: { createdAt: 'desc' },
  })
  await sendSettlementWebhook(payment.midtransOrderId, payment.grossAmount)

  const paid = await prisma.order.findUniqueOrThrow({ where: { id: row.id } })
  assert.equal(paid.status, 'PAID', 'order harus PAID setelah webhook')
  log(label, `order PAID, komisi ${paid.commissionAmount}, net EO ${paid.organizerNetAmount}`)
  return { ...order, id: row.id, commissionAmount: paid.commissionAmount, organizerNetAmount: paid.organizerNetAmount }
}

async function cleanupRun() {
  const ids = cleanup.orderIds
  const orderRows = ids.length
    ? await prisma.order.findMany({ where: { orderCode: { in: ids } }, select: { id: true } })
    : []
  const orderIds = orderRows.map((row) => row.id)
  const entityIds = [cleanup.eventId, cleanup.payoutId, cleanup.refundId, ...orderIds].filter(Boolean)

  const steps = [
    ['webhookEvent', () => prisma.webhookEvent.deleteMany({ where: { provider: 'MIDTRANS', receivedAt: { gte: startedAt } } })],
    ['emailLog', () => prisma.emailLog.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['pointTransaction', () => prisma.pointTransaction.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['voucherRedemption', () => prisma.voucherRedemption.deleteMany({ where: { orderId: { in: orderIds } } })],
    // Ledger must go before payout/refund: those relations are optional with
    // default SetNull, so deleting the parent first nulls payoutId/refundId and
    // the row can no longer be found.
    ['ledger', () => prisma.financialLedgerEntry.deleteMany({
      where: {
        OR: [
          { orderId: { in: orderIds } },
          { payoutId: cleanup.payoutId ?? '__none__' },
          { refundId: cleanup.refundId ?? '__none__' },
          // Payout/refund/event rows are deleted below, and those relations are
          // optional with default SetNull, so a leftover entry loses every link.
          // Scope by organizer + run window instead.
          { organizerId: cleanup.organizerId ?? '__none__', createdAt: { gte: startedAt } },
        ],
      },
    })],
    ['refund', () => prisma.refund.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['payoutAllocation', () => prisma.payoutAllocation.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['payout', () => prisma.payout.deleteMany({ where: { id: cleanup.payoutId ?? '__none__' } })],
    ['commission', () => prisma.commissionTransaction.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['payment', () => prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['ticket', () => prisma.ticket.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['attendee', () => prisma.orderAttendee.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['orderItem', () => prisma.orderItem.deleteMany({ where: { orderId: { in: orderIds } } })],
    ['order', () => prisma.order.deleteMany({ where: { id: { in: orderIds } } })],
    ['category', () => prisma.ticketCategory.deleteMany({ where: { eventId: cleanup.eventId ?? '__none__' } })],
    ['event', () => prisma.event.deleteMany({ where: { id: cleanup.eventId ?? '__none__' } })],
    ['auditLog', () => prisma.auditLog.deleteMany({ where: { entityId: { in: entityIds } } })],
    ['guestUser', () => prisma.user.deleteMany({ where: { email: { in: cleanup.emails } } })],
  ]

  const failed = []
  for (const [name, run] of steps) {
    try {
      const result = await run()
      if (result.count > 0) log('CLEANUP', `${name}: ${result.count} dihapus`)
    } catch (cause) {
      failed.push(`${name}: ${cause.message}`)
    }
  }
  if (failed.length) log('CLEANUP', `gagal: ${failed.join(' | ')}`)
  else log('CLEANUP', 'selesai tanpa sisa')
}

async function main() {
  log('1', 'Cek server')
  await api('/events?limit=1')

  log('2', 'Login admin & manager')
  const admin = await api('/auth/login', {
    method: 'POST',
    body: { email: 'admin@eventtixx.com', password: process.env.SEED_ADMIN_PASSWORD },
  })
  const manager = await api('/auth/login', {
    method: 'POST',
    body: { email: 'manager@eventtixx.com', password: process.env.SEED_DEMO_PASSWORD },
  })
  const me = await api('/auth/me', { token: manager.accessToken })
  assert.ok(me.organizer, 'manager harus punya organizer')
  cleanup.organizerId = me.organizer.id
  log('2', `organizer ${me.organizer.name} status ${me.organizer.status}`)

  log('3', 'Verifikasi organizer + rekening')
  if (me.organizer.status !== 'VERIFIED') {
    await api(`/admin/organizers/${me.organizer.id}`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: { status: 'VERIFIED' },
    })
  }
  let banks = await api('/manage/organizer/bank-accounts', { token: manager.accessToken })
  let primary = banks.find((bank) => bank.isPrimary && bank.status === 'VERIFIED')
  if (!primary) {
    const created = await api('/manage/organizer/bank-accounts', {
      method: 'POST',
      token: manager.accessToken,
      body: {
        bankCode: 'BCA',
        bankName: 'Bank Central Asia',
        accountNumber: '1234567890',
        accountHolderName: 'Dry Run EO',
        isPrimary: true,
      },
    })
    await api(`/admin/organizers/${me.organizer.id}/bank-accounts/${created.id}`, {
      method: 'PATCH',
      token: admin.accessToken,
      body: { status: 'VERIFIED' },
    })
    banks = await api('/manage/organizer/bank-accounts', { token: manager.accessToken })
    primary = banks.find((bank) => bank.isPrimary && bank.status === 'VERIFIED')
  }
  assert.ok(primary, 'rekening utama terverifikasi harus ada')
  log('3', `rekening utama ${primary.bankName} ${primary.accountNumber}`)

  log('4', 'EO buat event + kategori + ajukan review')
  const startAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
  const endAt = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const event = await api('/manage/events', {
    method: 'POST',
    token: manager.accessToken,
    body: { title, venueName: 'Venue Dry Run', city: 'Jakarta', startAt, endAt },
  })
  cleanup.eventId = event.id
  const category = await api(`/manage/events/${event.id}/categories`, {
    method: 'POST',
    token: manager.accessToken,
    body: { name: 'Dry Run Reguler', price: 100000, quota: 10, maxPerOrder: 5 },
  })
  await api(`/manage/events/${event.id}/submit`, { method: 'POST', token: manager.accessToken })
  const submitted = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
  assert.equal(submitted.status, 'PENDING_REVIEW', 'event harus PENDING_REVIEW')
  log('4', `event ${event.slug} PENDING_REVIEW`)

  log('5', 'Admin setujui event')
  await api(`/admin/events/${event.id}/approve`, { method: 'POST', token: admin.accessToken })
  const approved = await prisma.event.findUniqueOrThrow({ where: { id: event.id } })
  assert.equal(approved.status, 'PUBLISHED', 'event harus PUBLISHED')
  assert.equal(approved.commissionRateBps, 500, 'komisi event harus 500 bps')
  log('5', `PUBLISHED, komisi ${approved.commissionRateBps} bps`)

  log('6', 'Checkout 2 order tanpa fee + settlement')
  const orderA = await createPaidOrder({ managerToken: manager.accessToken, eventId: event.id, categoryId: category.id, label: 'A' })
  const orderB = await createPaidOrder({ managerToken: manager.accessToken, eventId: event.id, categoryId: category.id, label: 'B' })

  const summaryBefore = await api(`/manage/finance/summary?eventId=${event.id}`, { token: manager.accessToken })
  assert.equal(summaryBefore.balance, 190000, 'saldo awal harus 190000 (2 x 95000)')
  assert.equal(summaryBefore.event.grossSales, 200000, 'penjualan harus 200000')
  assert.equal(summaryBefore.event.commissionTotal, 10000, 'komisi harus 10000')
  log('6', `saldo ${summaryBefore.balance}, penjualan ${summaryBefore.event.grossSales}, komisi ${summaryBefore.event.commissionTotal}`)

  log('7', 'EO ajukan refund order B, admin setujui')
  await api(`/orders/${orderB.id}/refund-request`, {
    method: 'POST',
    token: manager.accessToken,
    body: { reason: 'Dry run refund penuh' },
  })
  const refundList = await api(`/admin/refunds?status=REQUESTED&eventId=${event.id}`, { token: admin.accessToken })
  const refund = refundList.items.find((item) => item.order.id === orderB.id)
  assert.ok(refund, 'refund REQUESTED harus muncul di antrean admin')
  cleanup.refundId = refund.id
  await api(`/admin/refunds/${refund.id}/approve`, { method: 'POST', token: admin.accessToken })

  const refundedOrder = await prisma.order.findUniqueOrThrow({ where: { id: orderB.id } })
  assert.equal(refundedOrder.status, 'REFUNDED', 'order B harus REFUNDED')
  const ticketsB = await prisma.ticket.findMany({ where: { orderId: orderB.id } })
  assert.ok(ticketsB.length > 0 && ticketsB.every((ticket) => ticket.status === 'CANCELLED'), 'tiket order B harus CANCELLED')
  const summaryAfterRefund = await api(`/manage/finance/summary?eventId=${event.id}`, { token: manager.accessToken })
  assert.equal(summaryAfterRefund.balance, 95000, 'saldo setelah refund harus 95000')
  assert.equal(summaryAfterRefund.totals.REFUND, -100000, 'ledger refund harus -100000')
  assert.equal(summaryAfterRefund.totals.COMMISSION_REVERSAL, 5000, 'pembalikan komisi harus 5000')
  log('7', `REFUNDED, saldo ${summaryAfterRefund.balance}, reversal ${summaryAfterRefund.totals.COMMISSION_REVERSAL}`)

  log('8', 'Event ONGOING -> FINISHED')
  await api(`/manage/events/${event.id}`, { method: 'PATCH', token: manager.accessToken, body: { status: 'ONGOING' } })
  await api(`/manage/events/${event.id}`, { method: 'PATCH', token: manager.accessToken, body: { status: 'FINISHED' } })
  log('8', 'event FINISHED')

  log('9', 'EO ajukan payout, admin approve, mark paid')
  const payout = await api('/manage/finance/payouts', {
    method: 'POST',
    token: manager.accessToken,
    body: { eventId: event.id },
  })
  cleanup.payoutId = payout.id
  assert.equal(payout.netAmount, 95000, 'payout harus 95000')
  await api(`/admin/payouts/${payout.id}/approve`, { method: 'POST', token: admin.accessToken })
  await api(`/admin/payouts/${payout.id}/mark-paid`, {
    method: 'POST',
    token: admin.accessToken,
    body: { providerRef: `DRYRUN-${stamp}` },
  })

  const finalSummary = await api(`/manage/finance/summary?eventId=${event.id}`, { token: manager.accessToken })
  assert.equal(finalSummary.balance, 0, 'saldo akhir harus 0')
  assert.equal(finalSummary.totals.PAYOUT, -95000, 'ledger payout harus -95000')
  const finalPayout = await prisma.payout.findUniqueOrThrow({ where: { id: payout.id } })
  assert.equal(finalPayout.status, 'PAID', 'payout harus PAID')
  log('9', `payout ${payout.payoutCode} PAID, saldo akhir ${finalSummary.balance}`)

  console.log('\n=== DRY RUN LULUS ===')
  console.log(`event: ${event.slug}`)
  console.log(`order A: ${orderA.orderCode} (PAID, net ${orderA.organizerNetAmount})`)
  console.log(`order B: ${orderB.orderCode} (REFUNDED, komisi dibalik 5000)`)
  console.log(`payout: ${payout.payoutCode} (PAID 95000)`)
}

try {
  await main()
} catch (cause) {
  console.error('\n=== DRY RUN GAGAL ===')
  console.error(cause)
  process.exitCode = 1
} finally {
  log('CLEANUP', 'membersihkan data dry run')
  await cleanupRun()
  await prisma.$disconnect()
}
