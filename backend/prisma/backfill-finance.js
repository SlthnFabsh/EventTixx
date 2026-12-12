import { OrderStatus } from '@prisma/client';
import { prisma } from '../src/lib/prisma.js';
import { financeService } from '../src/services/finance.service.js';
const orders = await prisma.order.findMany({
    where: {
        status: OrderStatus.PAID,
        commissionTransaction: { is: null },
    },
    select: {
        id: true,
        orderCode: true,
        subtotal: true,
        discountAmount: true,
        eventId: true,
        organizerId: true,
    },
    orderBy: { paidAt: 'asc' },
});
let processed = 0;
let skipped = 0;
for (const order of orders) {
    const settlement = await prisma.$transaction((tx) => financeService.recordOrderSettlement(tx, order));
    if (settlement) {
        processed += 1;
        console.log(`order ${order.orderCode}: dasar ${settlement.baseAmount}, komisi ${settlement.commissionAmount}, hak EO ${settlement.organizerNetAmount}`);
    }
    else {
        skipped += 1;
    }
}
console.log(`Backfill selesai. Diproses: ${processed}, dilewati: ${skipped}, kandidat: ${orders.length}`);
await prisma.$disconnect();
