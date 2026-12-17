import 'dotenv/config';
import { PrismaClient, RoleName, EventStatus } from '@prisma/client';
import bcrypt from 'bcrypt';
const prisma = new PrismaClient();
const DAY_MS = 24 * 60 * 60 * 1000;
const permissions = [
    { code: 'event.view_public', description: 'Melihat event publik' },
    { code: 'event.create', description: 'Membuat event' },
    { code: 'event.update', description: 'Mengubah event' },
    { code: 'event.delete', description: 'Menghapus (soft) event' },
    { code: 'ticket_category.manage', description: 'Mengelola kategori tiket' },
    { code: 'voucher.manage', description: 'Mengelola voucher' },
    { code: 'order.create', description: 'Membuat order' },
    { code: 'order.view_own', description: 'Melihat order milik sendiri' },
    { code: 'order.view_event', description: 'Melihat order pada event sendiri' },
    { code: 'order.view_all', description: 'Melihat seluruh order (monitoring)' },
    { code: 'ticket.view_own', description: 'Melihat tiket milik sendiri' },
    { code: 'ticket.scan', description: 'Scan dan validasi tiket' },
    { code: 'point.use', description: 'Menukar poin' },
    { code: 'user.manage', description: 'Mengelola user' },
    { code: 'role.manage', description: 'Mengelola role' },
    { code: 'permission.manage', description: 'Mengelola permission' },
    { code: 'report.view_all', description: 'Melihat seluruh laporan' },
    { code: 'report.view_event', description: 'Melihat laporan event sendiri' },
    { code: 'audit_log.view', description: 'Melihat audit log' },
    { code: 'organizer.manage', description: 'Mengelola profil dan anggota organizer' },
    { code: 'organizer.verify', description: 'Memverifikasi organizer' },
    { code: 'organizer.view_all', description: 'Melihat seluruh organizer' },
    { code: 'event.approve', description: 'Menyetujui atau menolak event' },
    { code: 'commission.manage', description: 'Mengelola aturan komisi' },
    { code: 'finance.view_own', description: 'Melihat keuangan organizer sendiri' },
    { code: 'finance.view_all', description: 'Melihat seluruh keuangan platform' },
    { code: 'payout.request', description: 'Mengajukan pencairan dana' },
    { code: 'payout.approve', description: 'Menyetujui dan memproses pencairan' },
    { code: 'refund.request', description: 'Mengajukan refund' },
    { code: 'refund.approve', description: 'Menyetujui refund' },
    { code: 'bank_account.manage', description: 'Mengelola rekening organizer' },
    { code: 'bank_account.verify', description: 'Memverifikasi rekening organizer' },
];
const rolePermissions = {
    [RoleName.SUPER_ADMIN]: [
        'event.view_public',
        'event.create',
        'event.update',
        'event.delete',
        'ticket_category.manage',
        'voucher.manage',
        'order.create',
        'order.view_own',
        'order.view_event',
        'order.view_all',
        'ticket.view_own',
        'user.manage',
        'role.manage',
        'permission.manage',
        'report.view_all',
        'report.view_event',
        'audit_log.view',
        'organizer.manage',
        'organizer.verify',
        'organizer.view_all',
        'event.approve',
        'commission.manage',
        'finance.view_all',
        'payout.approve',
        'refund.approve',
        'bank_account.verify',
    ],
    [RoleName.EVENT_ORGANIZER]: [
        'event.view_public',
        'event.create',
        'event.update',
        'event.delete',
        'ticket_category.manage',
        'voucher.manage',
        'order.create',
        'order.view_own',
        'order.view_event',
        'ticket.view_own',
        'report.view_event',
        'organizer.manage',
        'finance.view_own',
        'payout.request',
        'refund.request',
        'bank_account.manage',
        'point.use',
    ],
    [RoleName.GATE_OFFICER]: [
        'event.view_public',
        'order.create',
        'order.view_own',
        'ticket.view_own',
        'ticket.scan',
    ],
    [RoleName.CUSTOMER]: [
        'event.view_public',
        'order.create',
        'order.view_own',
        'ticket.view_own',
        'point.use',
        'refund.request',
    ],
};
const roleDescriptions = {
    [RoleName.SUPER_ADMIN]: 'Mengelola user, role, permission, dan memonitor seluruh sistem',
    [RoleName.EVENT_ORGANIZER]: 'Mengelola event, kategori tiket, dan voucher miliknya',
    [RoleName.GATE_OFFICER]: 'Scan QR dan validasi tiket pada event yang ditugaskan',
    [RoleName.CUSTOMER]: 'Member yang membeli tiket dan mengumpulkan poin',
};
const requireEnv = (name) => {
    const value = process.env[name]?.trim();
    if (!value) {
        throw new Error(`Environment variable ${name} wajib diisi. Tambahkan ke backend/.env sebelum menjalankan seed.`);
    }
    return value;
};
const addDays = (base, days) => new Date(base.getTime() + days * DAY_MS);
const main = async () => {
    const adminPassword = requireEnv('SEED_ADMIN_PASSWORD');
    const demoPassword = requireEnv('SEED_DEMO_PASSWORD');
    const now = new Date();
    const roles = new Map();
    for (const name of Object.values(RoleName)) {
        const role = await prisma.role.upsert({
            where: { name },
            update: { description: roleDescriptions[name] },
            create: { name, description: roleDescriptions[name] },
        });
        roles.set(name, role);
    }
    const permissionsByCode = new Map();
    for (const permission of permissions) {
        const row = await prisma.permission.upsert({
            where: { code: permission.code },
            update: { description: permission.description },
            create: permission,
        });
        permissionsByCode.set(row.code, row);
    }
    for (const name of Object.values(RoleName)) {
        const role = roles.get(name);
        if (!role)
            throw new Error(`Role ${name} tidak ditemukan`);
        await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
        const data = rolePermissions[name].map((code) => {
            const permission = permissionsByCode.get(code);
            if (!permission)
                throw new Error(`Permission ${code} tidak ditemukan`);
            return { roleId: role.id, permissionId: permission.id };
        });
        await prisma.rolePermission.createMany({ data, skipDuplicates: true });
    }
    const [adminHash, demoHash] = await Promise.all([
        bcrypt.hash(adminPassword, 12),
        bcrypt.hash(demoPassword, 12),
    ]);
    const admin = await prisma.user.upsert({
        where: { email: 'admin@eventtixx.com' },
        update: {
            name: 'Super Admin',
            roleId: roles.get(RoleName.SUPER_ADMIN).id,
            passwordHash: adminHash,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
        create: {
            name: 'Super Admin',
            email: 'admin@eventtixx.com',
            phone: '081100000001',
            passwordHash: adminHash,
            roleId: roles.get(RoleName.SUPER_ADMIN).id,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
    });
    const manager = await prisma.user.upsert({
        where: { email: 'manager@eventtixx.com' },
        update: {
            name: 'Event Organizer Demo',
            roleId: roles.get(RoleName.EVENT_ORGANIZER).id,
            passwordHash: demoHash,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
        create: {
            name: 'Event Organizer Demo',
            email: 'manager@eventtixx.com',
            phone: '081100000002',
            passwordHash: demoHash,
            roleId: roles.get(RoleName.EVENT_ORGANIZER).id,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
    });
    const gate = await prisma.user.upsert({
        where: { email: 'gate@eventtixx.com' },
        update: {
            name: 'Gate Officer Demo',
            roleId: roles.get(RoleName.GATE_OFFICER).id,
            passwordHash: demoHash,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
        create: {
            name: 'Gate Officer Demo',
            email: 'gate@eventtixx.com',
            phone: '081100000003',
            passwordHash: demoHash,
            roleId: roles.get(RoleName.GATE_OFFICER).id,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
    });
    const customer = await prisma.user.upsert({
        where: { email: 'customer@eventtixx.com' },
        update: {
            name: 'Customer Demo',
            roleId: roles.get(RoleName.CUSTOMER).id,
            passwordHash: demoHash,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
        create: {
            name: 'Customer Demo',
            email: 'customer@eventtixx.com',
            phone: '081100000004',
            passwordHash: demoHash,
            roleId: roles.get(RoleName.CUSTOMER).id,
            status: 'ACTIVE',
            emailVerifiedAt: now,
        },
    });
    const ownedOrganizer = await prisma.organizer.findFirst({
        where: { members: { some: { userId: manager.id, memberRole: 'OWNER' } } },
        orderBy: { createdAt: 'asc' },
    });
    const organizer = ownedOrganizer
        ? await prisma.organizer.update({
            where: { id: ownedOrganizer.id },
            data: {
                name: 'EventTixx Demo Organizer',
                slug: 'eventtixx-demo-organizer',
                description: 'Organizer demo untuk pengembangan marketplace EventTixx.',
                contactEmail: manager.email,
                contactPhone: manager.phone,
                status: 'VERIFIED',
                verifiedAt: now,
                verifiedById: admin.id,
            },
        })
        : await prisma.organizer.upsert({
            where: { slug: 'eventtixx-demo-organizer' },
            update: {
                name: 'EventTixx Demo Organizer',
                description: 'Organizer demo untuk pengembangan marketplace EventTixx.',
                contactEmail: manager.email,
                contactPhone: manager.phone,
                status: 'VERIFIED',
                verifiedAt: now,
                verifiedById: admin.id,
            },
            create: {
                name: 'EventTixx Demo Organizer',
                slug: 'eventtixx-demo-organizer',
                description: 'Organizer demo untuk pengembangan marketplace EventTixx.',
                contactEmail: manager.email,
                contactPhone: manager.phone,
                status: 'VERIFIED',
                verifiedAt: now,
                verifiedById: admin.id,
            },
        });
    await prisma.organizerMember.upsert({
        where: { organizerId_userId: { organizerId: organizer.id, userId: manager.id } },
        update: { memberRole: 'OWNER' },
        create: { organizerId: organizer.id, userId: manager.id, memberRole: 'OWNER' },
    });
    const existingBankAccount = await prisma.organizerBankAccount.findFirst({
        where: { organizerId: organizer.id, isPrimary: true },
    });
    if (existingBankAccount) {
        await prisma.organizerBankAccount.update({
            where: { id: existingBankAccount.id },
            data: {
                bankCode: 'BCA',
                bankName: 'Bank Central Asia',
                accountNumber: '1234567890',
                accountHolderName: 'EventTixx Demo Organizer',
                status: 'VERIFIED',
                verifiedAt: now,
                verifiedById: admin.id,
            },
        });
    }
    else {
        await prisma.organizerBankAccount.create({
            data: {
                organizerId: organizer.id,
                bankCode: 'BCA',
                bankName: 'Bank Central Asia',
                accountNumber: '1234567890',
                accountHolderName: 'EventTixx Demo Organizer',
                status: 'VERIFIED',
                isPrimary: true,
                verifiedAt: now,
                verifiedById: admin.id,
                createdById: manager.id,
            },
        });
    }
    const existingCommissionRule = await prisma.commissionRule.findFirst({
        where: { scope: 'GLOBAL', isActive: true },
    });
    if (!existingCommissionRule) {
        await prisma.commissionRule.create({
            data: {
                name: 'Komisi platform 3%',
                scope: 'GLOBAL',
                rateBps: 300,
                effectiveFrom: now,
                isActive: true,
                createdById: admin.id,
            },
        });
    } else if (existingCommissionRule.rateBps !== 300) {
        await prisma.commissionRule.update({
            where: { id: existingCommissionRule.id },
            data: { name: 'Komisi platform 3%', rateBps: 300 },
        });
    }
    const neonStart = addDays(now, 90);
    const sunsetStart = addDays(now, 150);
    const jazzStart = addDays(now, 60);
    const nusantaraStart = addDays(now, 110);
    const neonEvent = await prisma.event.upsert({
        where: { slug: 'neon-horizon-music-festival-2027' },
        update: {
            title: 'Neon Horizon Music Festival 2027',
            description: 'Festival musik dua hari dengan lineup elektronik, pop, dan rock lokal maupun internasional.',
            posterUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Gelora Bung Karno',
            venueAddress: 'Jl. Pintu Satu Senayan, Jakarta Pusat',
            city: 'Jakarta',
            startAt: neonStart,
            endAt: addDays(now, 91),
            status: EventStatus.PUBLISHED,
            deletedAt: null,
        },
        create: {
            createdById: manager.id,
            organizerId: organizer.id,
            title: 'Neon Horizon Music Festival 2027',
            slug: 'neon-horizon-music-festival-2027',
            description: 'Festival musik dua hari dengan lineup elektronik, pop, dan rock lokal maupun internasional.',
            posterUrl: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Gelora Bung Karno',
            venueAddress: 'Jl. Pintu Satu Senayan, Jakarta Pusat',
            city: 'Jakarta',
            startAt: neonStart,
            endAt: addDays(now, 91),
            status: EventStatus.PUBLISHED,
        },
    });
    const sunsetEvent = await prisma.event.upsert({
        where: { slug: 'sunset-acoustic-night-2027' },
        update: {
            title: 'Sunset Acoustic Night 2027',
            description: 'Malam akustik intim bersama musisi folk dan indie pilihan di Bandung.',
            posterUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Sabuga ITB',
            venueAddress: 'Jl. Tamansari No. 73, Bandung',
            city: 'Bandung',
            startAt: sunsetStart,
            endAt: null,
            status: EventStatus.PUBLISHED,
            deletedAt: null,
        },
        create: {
            createdById: manager.id,
            organizerId: organizer.id,
            title: 'Sunset Acoustic Night 2027',
            slug: 'sunset-acoustic-night-2027',
            description: 'Malam akustik intim bersama musisi folk dan indie pilihan di Bandung.',
            posterUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Sabuga ITB',
            venueAddress: 'Jl. Tamansari No. 73, Bandung',
            city: 'Bandung',
            startAt: sunsetStart,
            status: EventStatus.PUBLISHED,
        },
    });
    const jazzEvent = await prisma.event.upsert({
        where: { slug: 'java-jazz-soul-experience-2027' },
        update: {
            title: 'Java Jazz & Soul Experience 2027',
            description: 'Konser jazz dan soul spektakuler menampilkan musisi legendaris dalam format panggung megah.',
            posterUrl: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=80',
            venueName: 'JIExpo Kemayoran',
            venueAddress: 'Jl. Benyamin Sueb, Kemayoran, Jakarta Pusat',
            city: 'Jakarta',
            startAt: jazzStart,
            endAt: addDays(jazzStart, 1),
            status: EventStatus.PUBLISHED,
            deletedAt: null,
        },
        create: {
            createdById: manager.id,
            organizerId: organizer.id,
            title: 'Java Jazz & Soul Experience 2027',
            slug: 'java-jazz-soul-experience-2027',
            description: 'Konser jazz dan soul spektakuler menampilkan musisi legendaris dalam format panggung megah.',
            posterUrl: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=80',
            venueName: 'JIExpo Kemayoran',
            venueAddress: 'Jl. Benyamin Sueb, Kemayoran, Jakarta Pusat',
            city: 'Jakarta',
            startAt: jazzStart,
            endAt: addDays(jazzStart, 1),
            status: EventStatus.PUBLISHED,
        },
    });
    const nusantaraEvent = await prisma.event.upsert({
        where: { slug: 'sound-of-nusantara-festival-2027' },
        update: {
            title: 'Sound of Nusantara Festival 2027',
            description: 'Perayaan musik nusantara kontemporer berlatar kemegahan Candi Prambanan.',
            posterUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Pelataran Candi Prambanan',
            venueAddress: 'Jl. Raya Solo - Yogyakarta KM 16, Sleman',
            city: 'Yogyakarta',
            startAt: nusantaraStart,
            endAt: null,
            status: EventStatus.PUBLISHED,
            deletedAt: null,
        },
        create: {
            createdById: manager.id,
            organizerId: organizer.id,
            title: 'Sound of Nusantara Festival 2027',
            slug: 'sound-of-nusantara-festival-2027',
            description: 'Perayaan musik nusantara kontemporer berlatar kemegahan Candi Prambanan.',
            posterUrl: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80',
            venueName: 'Pelataran Candi Prambanan',
            venueAddress: 'Jl. Raya Solo - Yogyakarta KM 16, Sleman',
            city: 'Yogyakarta',
            startAt: nusantaraStart,
            status: EventStatus.PUBLISHED,
        },
    });
    await prisma.event.updateMany({
        where: { createdById: manager.id },
        data: { organizerId: organizer.id },
    });
    await prisma.event.updateMany({
        where: { createdById: manager.id, status: 'PUBLISHED', commissionRateBps: 0 },
        data: { commissionRateBps: 300 },
    });
    const demoCategories = [
        {
            eventId: neonEvent.id,
            name: 'Festival Pass',
            description: 'Akses seluruh area festival selama dua hari.',
            price: 750_000,
            quota: 500,
            maxPerOrder: 4,
            saleStartAt: addDays(now, -7),
            saleEndAt: neonStart,
        },
        {
            eventId: neonEvent.id,
            name: 'VIP Front Row',
            description: 'Area VIP di depan panggung plus merchandise eksklusif.',
            price: 1_500_000,
            quota: 100,
            maxPerOrder: 2,
            saleStartAt: addDays(now, -7),
            saleEndAt: neonStart,
        },
        {
            eventId: sunsetEvent.id,
            name: 'Regular',
            description: 'Tiket masuk reguler Sunset Acoustic Night.',
            price: 250_000,
            quota: 200,
            maxPerOrder: 4,
            saleStartAt: addDays(now, -7),
            saleEndAt: sunsetStart,
        },
        {
            eventId: jazzEvent.id,
            name: 'General Admission',
            description: 'Akses panggung utama Java Jazz.',
            price: 450_000,
            quota: 300,
            maxPerOrder: 4,
            saleStartAt: addDays(now, -7),
            saleEndAt: jazzStart,
        },
        {
            eventId: jazzEvent.id,
            name: 'VIP Lounge',
            description: 'Akses lounge VIP dan seating khusus dekat panggung.',
            price: 1_200_000,
            quota: 80,
            maxPerOrder: 2,
            saleStartAt: addDays(now, -7),
            saleEndAt: jazzStart,
        },
        {
            eventId: nusantaraEvent.id,
            name: 'Festival Standing',
            description: 'Tiket masuk festival area Candi Prambanan.',
            price: 350_000,
            quota: 400,
            maxPerOrder: 4,
            saleStartAt: addDays(now, -7),
            saleEndAt: nusantaraStart,
        },
    ];
    for (const category of demoCategories) {
        const existing = await prisma.ticketCategory.findFirst({
            where: { eventId: category.eventId, name: category.name },
        });
        if (existing) {
            await prisma.ticketCategory.update({
                where: { id: existing.id },
                data: {
                    description: category.description,
                    price: category.price,
                    quota: category.quota,
                    maxPerOrder: category.maxPerOrder,
                    saleStartAt: category.saleStartAt,
                    saleEndAt: category.saleEndAt,
                    isActive: true,
                },
            });
        }
        else {
            await prisma.ticketCategory.create({ data: category });
        }
    }
    await prisma.eventStaff.upsert({
        where: { eventId_userId: { eventId: neonEvent.id, userId: gate.id } },
        update: {},
        create: { eventId: neonEvent.id, userId: gate.id },
    });
    const [roleCount, permissionCount, userCount, eventCount, categoryCount] = await Promise.all([
        prisma.role.count(),
        prisma.permission.count(),
        prisma.user.count(),
        prisma.event.count(),
        prisma.ticketCategory.count(),
    ]);
    console.log('Seed selesai:');
    console.log(`  roles: ${roleCount}`);
    console.log(`  permissions: ${permissionCount}`);
    console.log(`  users: ${userCount} (admin: ${admin.email}, manager: ${manager.email})`);
    console.log(`  events: ${eventCount}`);
    console.log(`  ticket categories: ${categoryCount}`);
    console.log(`  gate officer ${gate.email} ditugaskan ke event "${neonEvent.title}"`);
    console.log(`  customer demo: ${customer.email}`);
};
main()
    .catch((error) => {
    console.error('Seed gagal:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
})
    .finally(async () => {
    await prisma.$disconnect();
});
