# ERD — EventTixx

Database: **PostgreSQL (Aiven)** · ORM: **Prisma**
Render diagram Mermaid di GitHub / VS Code (ekstensi Markdown Preview Mermaid) / https://mermaid.live

---

## 1. Diagram ERD

```mermaid
erDiagram
    ROLES ||--o{ USERS : "has"
    ROLES ||--o{ ROLE_PERMISSIONS : "grants"
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : "assigned"

    USERS ||--o{ REFRESH_TOKENS : "owns"
    USERS ||--o{ EVENTS : "creates"
    USERS ||--o{ EVENT_STAFF : "assigned as gate"
    EVENTS ||--o{ EVENT_STAFF : "has gate officers"

    EVENTS ||--o{ TICKET_CATEGORIES : "has"
    EVENTS ||--o{ ORDERS : "receives"
    EVENTS ||--o{ VOUCHERS : "scoped"

    USERS |o--o{ ORDERS : "member places (guest = null)"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    TICKET_CATEGORIES ||--o{ ORDER_ITEMS : "sold as"
    ORDERS ||--o{ PAYMENTS : "paid by"
    ORDERS ||--o{ TICKETS : "issues"
    ORDER_ITEMS ||--o{ TICKETS : "generates"
    TICKET_CATEGORIES ||--o{ TICKETS : "type"
    EVENTS ||--o{ TICKETS : "for"

    TICKETS ||--o{ TICKET_SCANS : "scanned"
    USERS ||--o{ TICKET_SCANS : "scanned by"

    USERS ||--o{ POINT_TRANSACTIONS : "earns/uses"
    ORDERS |o--o{ POINT_TRANSACTIONS : "related"

    VOUCHERS ||--o{ VOUCHER_REDEMPTIONS : "used"
    ORDERS ||--o| VOUCHER_REDEMPTIONS : "applies"

    ORDERS |o--o{ EMAIL_LOGS : "notifies"
    USERS |o--o{ AUDIT_LOGS : "acts"

    ROLES {
        int id PK
        enum name UK "SUPER_ADMIN|EVENT_ORGANIZER|GATE_OFFICER|CUSTOMER"
        string description
    }
    PERMISSIONS {
        int id PK
        string code UK "ex: event.create"
        string description
    }
    ROLE_PERMISSIONS {
        int roleId PK,FK
        int permissionId PK,FK
    }
    USERS {
        uuid id PK
        int roleId FK
        string name
        string email UK
        string phone
        string passwordHash
        enum status "ACTIVE|SUSPENDED"
        datetime emailVerifiedAt
        int pointBalance
        datetime createdAt
    }
    REFRESH_TOKENS {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        datetime expiresAt
        datetime revokedAt
    }
    EVENTS {
        uuid id PK
        uuid createdById FK
        string title
        string slug UK
        text description
        string posterUrl
        string venueName
        string venueAddress
        string city
        datetime startAt
        datetime endAt
        enum status "DRAFT|PUBLISHED|ONGOING|FINISHED|CANCELLED"
        datetime deletedAt
    }
    EVENT_STAFF {
        uuid eventId PK,FK
        uuid userId PK,FK
    }
    TICKET_CATEGORIES {
        uuid id PK
        uuid eventId FK
        string name
        int price "IDR"
        int quota
        int sold
        int reserved
        int maxPerOrder
        datetime saleStartAt
        datetime saleEndAt
        bool isActive
    }
    ORDERS {
        uuid id PK
        string orderCode UK
        uuid userId FK "NULL = guest"
        uuid eventId FK
        string buyerName
        string buyerEmail
        string buyerPhone
        int subtotal
        int discountAmount
        int pointsUsed
        int pointsEarned
        int totalAmount
        enum status "PENDING|PAID|EXPIRED|FAILED|CANCELLED|REFUNDED"
        string accessToken UK "guest access"
        datetime expiresAt
        datetime paidAt
    }
    ORDER_ITEMS {
        uuid id PK
        uuid orderId FK
        uuid ticketCategoryId FK
        int quantity
        int unitPrice
        int subtotal
    }
    PAYMENTS {
        uuid id PK
        uuid orderId FK
        string midtransOrderId UK
        string snapToken
        string paymentType
        enum status
        int grossAmount
        string transactionId
        string fraudStatus
        json rawNotification
        datetime paidAt
    }
    TICKETS {
        uuid id PK
        string ticketCode UK "human readable"
        string qrToken UK "random, in QR"
        uuid orderId FK
        uuid orderItemId FK
        uuid eventId FK
        uuid ticketCategoryId FK
        string holderName
        enum status "ACTIVE|USED|CANCELLED"
        datetime usedAt
    }
    TICKET_SCANS {
        uuid id PK
        uuid ticketId FK "nullable"
        uuid eventId FK "nullable"
        uuid scannedById FK
        enum result "VALID|ALREADY_USED|INVALID|WRONG_EVENT|CANCELLED"
        string scannedPayload
        datetime scannedAt
    }
    POINT_TRANSACTIONS {
        uuid id PK
        uuid userId FK
        uuid orderId FK
        enum type "EARN|REDEEM|REFUND|EXPIRE|ADJUST"
        int points "+/-"
        int balanceAfter
        string note
    }
    VOUCHERS {
        uuid id PK
        string code UK
        enum discountType "PERCENT|FIXED"
        int discountValue
        int maxDiscount
        int minPurchase
        int quota
        int used
        bool memberOnly
        uuid eventId FK "nullable = all events"
        datetime startAt
        datetime endAt
        bool isActive
    }
    VOUCHER_REDEMPTIONS {
        uuid id PK
        uuid voucherId FK
        uuid orderId FK,UK
        uuid userId FK
    }
    EMAIL_LOGS {
        uuid id PK
        uuid orderId FK
        string toEmail
        string type
        enum status "QUEUED|SENT|FAILED"
        string errorMessage
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actorId FK
        string action
        string entity
        string entityId
        json metadata
    }
```

---

## 2. Kamus Data Singkat (tabel kunci)

| Tabel | Catatan penting |
|---|---|
| `users` | **Hanya Member & staff.** Guest TIDAK ada di sini. |
| `orders` | `userId` NULL = Guest. `buyerName/Email/Phone` selalu terisi (snapshot). `accessToken` untuk Guest membuka tiket. |
| `ticket_categories` | `sold` = sudah PAID, `reserved` = order PENDING. Constraint `sold + reserved <= quota`. |
| `payments` | 1 order bisa >1 payment (retry). `midtransOrderId` dikirim ke Midtrans sebagai `order_id` (format: `orderCode-<attempt>`). |
| `tickets` | 1 baris per tiket fisik/digital. `qrToken` yang masuk ke QR — **bukan** `id`. |
| `ticket_scans` | Log SEMUA percobaan scan (valid maupun gagal). |
| `point_transactions` | Ledger poin. `users.pointBalance` = cache saldo; selalu update dalam transaksi yang sama. |
| `event_staff` | Penugasan Gate Officer ke event. |

## 3. Constraint & Index Tambahan (jalankan via migration SQL)

Prisma tidak mendukung CHECK constraint secara native. Tambahkan lewat migration kustom:

```sql
-- Anti overselling (lapis kedua selain logika aplikasi)
ALTER TABLE "ticket_categories"
  ADD CONSTRAINT chk_stock CHECK (sold >= 0 AND reserved >= 0 AND sold + reserved <= quota);

ALTER TABLE "orders"
  ADD CONSTRAINT chk_order_amount CHECK ("totalAmount" >= 0 AND "subtotal" >= 0);

ALTER TABLE "users"
  ADD CONSTRAINT chk_points CHECK ("pointBalance" >= 0);
```

Cara: `npx prisma migrate dev --create-only --name add_checks`, lalu tempel SQL di file migration yang dihasilkan, kemudian `npx prisma migrate dev`.

Index penting sudah ada di schema (`@@index`). Untuk monitoring, query sering memakai: `orders(status, createdAt)`, `orders(buyerEmail)`, `tickets(qrToken)`, `events(status, startAt)`.

---

## 4. Seed Data Wajib

**Roles:** `SUPER_ADMIN`, `EVENT_ORGANIZER`, `GATE_OFFICER`, `CUSTOMER`

**Permissions** (lihat matriks di PRD §3):
```
event.view_public, event.create, event.update, event.delete,
ticket_category.manage, voucher.manage,
order.create, order.view_own, order.view_event, order.view_all,
ticket.view_own, ticket.scan, point.use,
user.manage, role.manage, permission.manage,
report.view_all, report.view_event, audit_log.view
```

**User awal:** 1 Super Admin (`admin@eventtixx.com`, password dari env `SEED_ADMIN_PASSWORD`), serta data demo: 1 Event Organizer, 1 Gate Officer, 1 Customer, 2 event dengan 3 kategori tiket.

---

## 5. Prisma Schema Lengkap

Salin ke `backend/prisma/schema.prisma`. Setelah itu jalankan `npx prisma validate` untuk memastikan valid.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ───────────── ENUMS ─────────────
enum RoleName {
  SUPER_ADMIN
  EVENT_ORGANIZER
  GATE_OFFICER
  CUSTOMER
}

enum UserStatus {
  ACTIVE
  SUSPENDED
}

enum EventStatus {
  DRAFT
  PUBLISHED
  ONGOING
  FINISHED
  CANCELLED
}

enum OrderStatus {
  PENDING
  PAID
  EXPIRED
  FAILED
  CANCELLED
  REFUNDED
}

enum PaymentStatus {
  PENDING
  SETTLEMENT
  DENIED
  EXPIRED
  CANCELLED
  FAILED
  REFUNDED
}

enum TicketStatus {
  ACTIVE
  USED
  CANCELLED
}

enum ScanResult {
  VALID
  ALREADY_USED
  INVALID
  WRONG_EVENT
  CANCELLED
}

enum PointType {
  EARN
  REDEEM
  REFUND
  EXPIRE
  ADJUST
}

enum DiscountType {
  PERCENT
  FIXED
}

enum EmailStatus {
  QUEUED
  SENT
  FAILED
}

// ───────────── RBAC ─────────────
model Role {
  id          Int              @id @default(autoincrement())
  name        RoleName         @unique
  description String?
  users       User[]
  permissions RolePermission[]

  @@map("roles")
}

model Permission {
  id          Int              @id @default(autoincrement())
  code        String           @unique
  description String?
  roles       RolePermission[]

  @@map("permissions")
}

model RolePermission {
  roleId       Int
  permissionId Int
  role         Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission   Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@map("role_permissions")
}

// ───────────── USERS ─────────────
model User {
  id              String    @id @default(uuid())
  roleId          Int
  name            String
  email           String    @unique
  phone           String?
  passwordHash    String
  status          UserStatus @default(ACTIVE)
  emailVerifiedAt DateTime?
  pointBalance    Int       @default(0)
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  role              Role               @relation(fields: [roleId], references: [id])
  refreshTokens     RefreshToken[]
  eventsCreated     Event[]            @relation("EventCreator")
  staffAssignments  EventStaff[]
  orders            Order[]
  scans             TicketScan[]
  pointTransactions PointTransaction[]
  voucherRedemptions VoucherRedemption[]
  vouchersCreated   Voucher[]          @relation("VoucherCreator")
  auditLogs         AuditLog[]

  @@index([roleId])
  @@map("users")
}

model RefreshToken {
  id        String    @id @default(uuid())
  userId    String
  tokenHash String    @unique
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@map("refresh_tokens")
}

// ───────────── EVENTS ─────────────
model Event {
  id           String      @id @default(uuid())
  createdById  String
  title        String
  slug         String      @unique
  description  String?     @db.Text
  posterUrl    String?
  venueName    String
  venueAddress String?
  city         String
  startAt      DateTime
  endAt        DateTime?
  status       EventStatus @default(DRAFT)
  deletedAt    DateTime?
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt

  createdBy  User             @relation("EventCreator", fields: [createdById], references: [id])
  categories TicketCategory[]
  staff      EventStaff[]
  orders     Order[]
  tickets    Ticket[]
  vouchers   Voucher[]
  scans      TicketScan[]

  @@index([status, startAt])
  @@index([city])
  @@map("events")
}

model EventStaff {
  eventId   String
  userId    String
  createdAt DateTime @default(now())

  event Event @relation(fields: [eventId], references: [id], onDelete: Cascade)
  user  User  @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([eventId, userId])
  @@map("event_staff")
}

model TicketCategory {
  id          String    @id @default(uuid())
  eventId     String
  name        String
  description String?
  price       Int
  quota       Int
  sold        Int       @default(0)
  reserved    Int       @default(0)
  maxPerOrder Int       @default(5)
  saleStartAt DateTime?
  saleEndAt   DateTime?
  isActive    Boolean   @default(true)
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  event      Event       @relation(fields: [eventId], references: [id], onDelete: Cascade)
  orderItems OrderItem[]
  tickets    Ticket[]

  @@index([eventId])
  @@map("ticket_categories")
}

// ───────────── ORDERS & PAYMENTS ─────────────
model Order {
  id             String      @id @default(uuid())
  orderCode      String      @unique
  userId         String?     // NULL = Guest
  eventId        String
  buyerName      String
  buyerEmail     String
  buyerPhone     String
  subtotal       Int
  discountAmount Int         @default(0)
  pointsUsed     Int         @default(0)
  pointsEarned   Int         @default(0)
  totalAmount    Int
  status         OrderStatus @default(PENDING)
  accessToken    String      @unique
  expiresAt      DateTime
  paidAt         DateTime?
  createdAt      DateTime    @default(now())
  updatedAt      DateTime    @updatedAt

  user               User?               @relation(fields: [userId], references: [id])
  event              Event               @relation(fields: [eventId], references: [id])
  items              OrderItem[]
  payments           Payment[]
  tickets            Ticket[]
  pointTransactions  PointTransaction[]
  voucherRedemption  VoucherRedemption?
  emailLogs          EmailLog[]

  @@index([status, createdAt])
  @@index([buyerEmail])
  @@index([userId])
  @@index([eventId, status])
  @@index([status, expiresAt])
  @@map("orders")
}

model OrderItem {
  id               String @id @default(uuid())
  orderId          String
  ticketCategoryId String
  quantity         Int
  unitPrice        Int
  subtotal         Int

  order          Order          @relation(fields: [orderId], references: [id], onDelete: Cascade)
  ticketCategory TicketCategory @relation(fields: [ticketCategoryId], references: [id])
  tickets        Ticket[]

  @@index([orderId])
  @@map("order_items")
}

model Payment {
  id              String        @id @default(uuid())
  orderId         String
  midtransOrderId String        @unique
  snapToken       String?
  redirectUrl     String?
  paymentType     String?
  transactionId   String?
  fraudStatus     String?
  status          PaymentStatus @default(PENDING)
  grossAmount     Int
  rawNotification Json?
  paidAt          DateTime?
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt

  order Order @relation(fields: [orderId], references: [id], onDelete: Cascade)

  @@index([orderId])
  @@index([status])
  @@map("payments")
}

// ───────────── TICKETS & SCAN ─────────────
model Ticket {
  id               String       @id @default(uuid())
  ticketCode       String       @unique
  qrToken          String       @unique
  orderId          String
  orderItemId      String
  eventId          String
  ticketCategoryId String
  holderName       String?
  status           TicketStatus @default(ACTIVE)
  usedAt           DateTime?
  createdAt        DateTime     @default(now())

  order          Order          @relation(fields: [orderId], references: [id])
  orderItem      OrderItem      @relation(fields: [orderItemId], references: [id])
  event          Event          @relation(fields: [eventId], references: [id])
  ticketCategory TicketCategory @relation(fields: [ticketCategoryId], references: [id])
  scans          TicketScan[]

  @@index([orderId])
  @@index([eventId, status])
  @@map("tickets")
}

model TicketScan {
  id             String     @id @default(uuid())
  ticketId       String?
  eventId        String?
  scannedById    String
  result         ScanResult
  scannedPayload String
  deviceInfo     String?
  scannedAt      DateTime   @default(now())

  ticket    Ticket? @relation(fields: [ticketId], references: [id])
  event     Event?  @relation(fields: [eventId], references: [id])
  scannedBy User    @relation(fields: [scannedById], references: [id])

  @@index([ticketId])
  @@index([eventId, scannedAt])
  @@map("ticket_scans")
}

// ───────────── POINTS & VOUCHERS ─────────────
model PointTransaction {
  id           String    @id @default(uuid())
  userId       String
  orderId      String?
  type         PointType
  points       Int       // positif = tambah, negatif = kurang
  balanceAfter Int
  note         String?
  createdAt    DateTime  @default(now())

  user  User   @relation(fields: [userId], references: [id])
  order Order? @relation(fields: [orderId], references: [id])

  @@index([userId, createdAt])
  @@map("point_transactions")
}

model Voucher {
  id            String       @id @default(uuid())
  code          String       @unique
  description   String?
  discountType  DiscountType
  discountValue Int          // PERCENT: 1-100, FIXED: Rupiah
  maxDiscount   Int?
  minPurchase   Int          @default(0)
  quota         Int?
  used          Int          @default(0)
  memberOnly    Boolean      @default(false)
  eventId       String?
  startAt       DateTime
  endAt         DateTime
  isActive      Boolean      @default(true)
  createdById   String
  createdAt     DateTime     @default(now())

  event       Event?              @relation(fields: [eventId], references: [id])
  createdBy   User                @relation("VoucherCreator", fields: [createdById], references: [id])
  redemptions VoucherRedemption[]

  @@map("vouchers")
}

model VoucherRedemption {
  id        String   @id @default(uuid())
  voucherId String
  orderId   String   @unique
  userId    String?
  createdAt DateTime @default(now())

  voucher Voucher @relation(fields: [voucherId], references: [id])
  order   Order   @relation(fields: [orderId], references: [id])
  user    User?   @relation(fields: [userId], references: [id])

  @@map("voucher_redemptions")
}

// ───────────── LOGS ─────────────
model EmailLog {
  id           String      @id @default(uuid())
  orderId      String?
  toEmail      String
  type         String      // TICKET | WELCOME | RESET_PASSWORD | VERIFY_EMAIL
  subject      String
  status       EmailStatus @default(QUEUED)
  errorMessage String?
  sentAt       DateTime?
  createdAt    DateTime    @default(now())

  order Order? @relation(fields: [orderId], references: [id])

  @@index([status])
  @@index([orderId])
  @@map("email_logs")
}

model AuditLog {
  id        String   @id @default(uuid())
  actorId   String?
  action    String
  entity    String
  entityId  String?
  metadata  Json?
  ipAddress String?
  createdAt DateTime @default(now())

  actor User? @relation(fields: [actorId], references: [id])

  @@index([entity, entityId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

> **Catatan untuk agent:** relasi `User` ↔ `Voucher`/`VoucherRedemption` harus lengkap di kedua sisi agar `prisma validate` lolos. Jika ada error relasi, perbaiki sisi yang kurang, **jangan** menghapus relasi.

---

## 6. Delta Marketplace (Rencana)

> Bagian ini adalah **usulan perubahan**, belum diterapkan ke `schema.prisma`.
> Keputusan bisnis dan urutan pengerjaan ada di `docs/MARKETPLACE.md`.
> Prinsip migrasi: **additive**. Jangan drop/rename kolom lama sampai alur baru stabil.

### 6.1 Enum baru dan perubahan

`EventStatus` di §5 diganti dengan versi berikut (dua nilai baru):

```prisma
enum EventStatus {
  DRAFT
  PENDING_REVIEW
  REJECTED
  PUBLISHED
  ONGOING
  FINISHED
  CANCELLED
}

enum OrganizerStatus {
  PENDING
  VERIFIED
  SUSPENDED
}

enum OrganizerMemberRole {
  OWNER
  MANAGER
  FINANCE
  GATE
}

enum BankAccountStatus {
  PENDING
  VERIFIED
  REJECTED
}

enum CommissionScope {
  GLOBAL
  ORGANIZER
  EVENT
}

enum CommissionStatus {
  ACCRUED
  REVERSED
}

enum LedgerEntryType {
  SALE
  COMMISSION
  GATEWAY_FEE
  REFUND
  COMMISSION_REVERSAL
  PAYOUT
  ADJUSTMENT
}

enum PayoutStatus {
  REQUESTED
  UNDER_REVIEW
  APPROVED
  PROCESSING
  PAID
  REJECTED
  FAILED
}

enum RefundStatus {
  REQUESTED
  APPROVED
  REJECTED
  PROCESSING
  COMPLETED
  FAILED
}

enum WebhookStatus {
  RECEIVED
  PROCESSED
  IGNORED
  FAILED
}
```

### 6.2 Relasi baru (ringkas)

```mermaid
erDiagram
    ORGANIZERS ||--o{ ORGANIZER_MEMBERS : has
    USERS ||--o{ ORGANIZER_MEMBERS : joins
    ORGANIZERS ||--o{ ORGANIZER_BANK_ACCOUNTS : owns
    ORGANIZERS ||--o{ EVENTS : runs
    ORGANIZERS ||--o{ COMMISSION_TRANSACTIONS : earns
    ORGANIZERS ||--o{ FINANCIAL_LEDGER : posts
    ORGANIZERS ||--o{ PAYOUTS : receives
    ORGANIZERS ||--o{ REFUNDS : handles
    EVENTS ||--o{ COMMISSION_RULES : scoped
    EVENTS ||--o{ COMMISSION_TRANSACTIONS : generates
    EVENTS ||--o{ PAYOUTS : settled_by
    EVENTS ||--o{ REFUNDS : refunded_by
    ORDERS ||--|| COMMISSION_TRANSACTIONS : one_commission
    ORDERS ||--o| PAYOUT_ALLOCATIONS : allocated_to
    PAYOUTS ||--o{ PAYOUT_ALLOCATIONS : contains
    PAYOUTS ||--o{ FINANCIAL_LEDGER : posts
    ORDERS ||--o{ REFUNDS : refunded_by
    REFUNDS ||--o{ FINANCIAL_LEDGER : posts
    COMMISSION_RULES ||--o{ COMMISSION_TRANSACTIONS : applied_to
```

### 6.3 Model baru

Tambahkan ke `schema.prisma`:

```prisma
model Organizer {
  id           String          @id @default(uuid())
  name         String
  slug         String          @unique
  description  String?         @db.Text
  logoUrl      String?
  contactEmail String
  contactPhone String?
  status       OrganizerStatus @default(PENDING)
  verifiedAt   DateTime?
  verifiedById String?
  createdAt    DateTime        @default(now())
  updatedAt    DateTime        @updatedAt

  verifiedBy             User?                   @relation("OrganizerVerifier", fields: [verifiedById], references: [id])
  members                OrganizerMember[]
  bankAccounts           OrganizerBankAccount[]
  events                 Event[]
  commissionRules        CommissionRule[]
  commissionTransactions CommissionTransaction[]
  ledgerEntries          FinancialLedgerEntry[]
  payouts                Payout[]
  refunds                Refund[]

  @@index([status])
  @@map("organizers")
}

model OrganizerMember {
  organizerId String
  userId      String
  memberRole  OrganizerMemberRole @default(MANAGER)
  createdAt   DateTime            @default(now())

  organizer Organizer @relation(fields: [organizerId], references: [id], onDelete: Cascade)
  user      User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([organizerId, userId])
  @@index([userId])
  @@map("organizer_members")
}

model OrganizerBankAccount {
  id                String            @id @default(uuid())
  organizerId       String
  bankCode          String
  bankName          String
  accountNumber     String
  accountHolderName String
  status            BankAccountStatus @default(PENDING)
  isPrimary         Boolean           @default(false)
  verifiedAt        DateTime?
  verifiedById      String?
  createdById       String
  createdAt         DateTime          @default(now())
  updatedAt         DateTime          @updatedAt

  organizer  Organizer @relation(fields: [organizerId], references: [id], onDelete: Cascade)
  verifiedBy User?     @relation("BankAccountVerifier", fields: [verifiedById], references: [id])
  createdBy  User      @relation("BankAccountCreator", fields: [createdById], references: [id])
  payouts    Payout[]

  @@index([organizerId, status])
  @@map("organizer_bank_accounts")
}

model CommissionRule {
  id            String          @id @default(uuid())
  name          String
  scope         CommissionScope
  organizerId   String?
  eventId       String?
  rateBps       Int
  effectiveFrom DateTime
  effectiveTo   DateTime?
  isActive      Boolean         @default(true)
  createdById   String
  createdAt     DateTime        @default(now())

  organizer    Organizer?              @relation(fields: [organizerId], references: [id])
  event        Event?                  @relation(fields: [eventId], references: [id])
  createdBy    User                    @relation(fields: [createdById], references: [id])
  transactions CommissionTransaction[]

  @@index([scope, isActive])
  @@index([organizerId])
  @@index([eventId])
  @@map("commission_rules")
}

model CommissionTransaction {
  id          String           @id @default(uuid())
  orderId     String           @unique
  eventId     String
  organizerId String
  ruleId      String?
  baseAmount  Int
  rateBps     Int
  amount      Int
  status      CommissionStatus @default(ACCRUED)
  createdAt   DateTime         @default(now())

  order     Order           @relation(fields: [orderId], references: [id])
  event     Event           @relation(fields: [eventId], references: [id])
  organizer Organizer       @relation(fields: [organizerId], references: [id])
  rule      CommissionRule? @relation(fields: [ruleId], references: [id])

  @@index([eventId, status])
  @@index([organizerId, createdAt])
  @@map("commission_transactions")
}

model FinancialLedgerEntry {
  id          String          @id @default(uuid())
  organizerId String?
  eventId     String?
  orderId     String?
  payoutId    String?
  refundId    String?
  entryType   LedgerEntryType
  amount      Int
  currency    String          @default("IDR")
  description String?
  createdById String?
  createdAt   DateTime        @default(now())

  organizer Organizer? @relation(fields: [organizerId], references: [id])
  event     Event?     @relation(fields: [eventId], references: [id])
  order     Order?     @relation(fields: [orderId], references: [id])
  payout    Payout?    @relation(fields: [payoutId], references: [id])
  refund    Refund?    @relation(fields: [refundId], references: [id])
  createdBy User?      @relation(fields: [createdById], references: [id])

  @@index([organizerId, createdAt])
  @@index([eventId, entryType])
  @@index([orderId])
  @@map("financial_ledger")
}

model Payout {
  id              String       @id @default(uuid())
  payoutCode      String       @unique
  organizerId     String
  eventId         String
  bankAccountId   String
  grossSales      Int
  commissionTotal Int
  gatewayFeeTotal Int
  refundTotal     Int          @default(0)
  netAmount       Int
  status          PayoutStatus @default(REQUESTED)
  requestedById   String
  approvedById    String?
  approvedAt      DateTime?
  processedAt     DateTime?
  provider        String?
  providerRef     String?
  transferProofFilename String?
  failureReason   String?
  notes           String?
  createdAt       DateTime     @default(now())
  updatedAt       DateTime     @updatedAt

  organizer    Organizer            @relation(fields: [organizerId], references: [id])
  event        Event                @relation(fields: [eventId], references: [id])
  bankAccount  OrganizerBankAccount @relation(fields: [bankAccountId], references: [id])
  requestedBy  User                 @relation("PayoutRequester", fields: [requestedById], references: [id])
  approvedBy   User?                @relation("PayoutApprover", fields: [approvedById], references: [id])
  allocations  PayoutAllocation[]
  ledgerEntries FinancialLedgerEntry[]

  @@index([organizerId, status])
  @@index([eventId])
  @@map("payouts")
}

model PayoutAllocation {
  id        String   @id @default(uuid())
  payoutId  String
  orderId   String   @unique
  amount    Int
  createdAt DateTime @default(now())

  payout Payout @relation(fields: [payoutId], references: [id], onDelete: Cascade)
  order  Order  @relation(fields: [orderId], references: [id])

  @@index([payoutId])
  @@map("payout_allocations")
}

model Refund {
  id                       String       @id @default(uuid())
  refundCode               String       @unique
  orderId                  String
  paymentId                String?
  organizerId              String
  eventId                  String
  amount                   Int
  reason                   String?
  notes                    String?
  status                   RefundStatus @default(REQUESTED)
  requestedById            String?
  approvedById             String?
  approvedAt               DateTime?
  processedAt              DateTime?
  provider                 String?
  providerRef              String?
  commissionReversalAmount Int          @default(0)
  gatewayFeeReversalAmount Int          @default(0)
  createdAt                DateTime     @default(now())
  updatedAt                DateTime     @updatedAt

  order       Order     @relation(fields: [orderId], references: [id])
  payment     Payment?  @relation(fields: [paymentId], references: [id])
  organizer   Organizer @relation(fields: [organizerId], references: [id])
  event       Event     @relation(fields: [eventId], references: [id])
  requestedBy User?     @relation("RefundRequester", fields: [requestedById], references: [id])
  approvedBy  User?     @relation("RefundApprover", fields: [approvedById], references: [id])
  ledgerEntries FinancialLedgerEntry[]

  @@index([orderId])
  @@index([organizerId, status])
  @@index([eventId, status])
  @@map("refunds")
}

model WebhookEvent {
  id             String        @id @default(uuid())
  provider       String
  dedupeKey      String        @unique
  eventType      String
  payload        Json
  signatureValid Boolean       @default(false)
  status         WebhookStatus @default(RECEIVED)
  error          String?
  receivedAt     DateTime      @default(now())
  processedAt    DateTime?

  @@index([provider, receivedAt])
  @@map("webhook_events")
}
```

### 6.4 Perubahan model lama

Tambahkan field/relasi berikut ke model yang sudah ada:

```prisma
// Event
  organizerId       String   // nullable di migration 1, NOT NULL setelah backfill
  submittedAt       DateTime?
  reviewedAt        DateTime?
  reviewedById      String?
  reviewNote        String?
  commissionRateBps Int      @default(0)

  organizer              Organizer              @relation(fields: [organizerId], references: [id])
  reviewedBy             User?                  @relation("EventReviewer", fields: [reviewedById], references: [id])
  commissionRules        CommissionRule[]
  commissionTransactions CommissionTransaction[]
  ledgerEntries          FinancialLedgerEntry[]
  payouts                Payout[]
  refunds                Refund[]

  @@index([organizerId, status])

// Order
  organizerId        String   // nullable di migration 1, NOT NULL setelah backfill
  commissionAmount   Int    @default(0)
  commissionRateBps  Int    @default(0)
  gatewayFeeAmount   Int    @default(0)
  organizerNetAmount Int    @default(0)
  refundedAmount     Int    @default(0)

  organizer             Organizer              @relation(fields: [organizerId], references: [id])
  commissionTransaction CommissionTransaction?
  payoutAllocation      PayoutAllocation?
  refunds               Refund[]
  ledgerEntries         FinancialLedgerEntry[]

  @@index([organizerId, status])

// Payment
  provider       String @default("MIDTRANS")
  refundedAmount Int    @default(0)

  refunds Refund[]

// User
  organizerMemberships   OrganizerMember[]
  verifiedOrganizers     Organizer[]            @relation("OrganizerVerifier")
  bankAccountsCreated    OrganizerBankAccount[] @relation("BankAccountCreator")
  bankAccountsVerified   OrganizerBankAccount[] @relation("BankAccountVerifier")
  commissionRulesCreated CommissionRule[]
  eventsReviewed         Event[]                @relation("EventReviewer")
  payoutsRequested       Payout[]               @relation("PayoutRequester")
  payoutsApproved        Payout[]               @relation("PayoutApprover")
  refundsRequested       Refund[]               @relation("RefundRequester")
  refundsApproved        Refund[]               @relation("RefundApprover")
  ledgerEntriesCreated   FinancialLedgerEntry[]
```

`CheckoutPricingSetting` diubah default-nya agar pembeli tidak dikenakan biaya tambahan:

```prisma
  serviceFeeRateBps Int      @default(0)
  localTaxRateBps   Int      @default(0)
```

### 6.5 Constraint & index tambahan

Prisma tidak bisa mengekspresikan partial unique index dan CHECK constraint. Tambahkan lewat migration SQL:

```sql
-- Satu rekening utama per organizer
CREATE UNIQUE INDEX uq_organizer_primary_bank
  ON organizer_bank_accounts ("organizerId")
  WHERE "isPrimary" = true;

-- Satu payout aktif per event (yang REJECTED/FAILED boleh dicoba ulang)
CREATE UNIQUE INDEX uq_payout_event_active
  ON payouts ("eventId")
  WHERE status NOT IN ('REJECTED', 'FAILED');

-- Ledger tidak boleh berisi angka nol
ALTER TABLE financial_ledger
  ADD CONSTRAINT chk_ledger_amount CHECK (amount <> 0);

-- Tarif komisi 0–100%
ALTER TABLE commission_rules
  ADD CONSTRAINT chk_commission_rate CHECK ("rateBps" BETWEEN 0 AND 10000);

-- Setelah backfill selesai
ALTER TABLE events
  ALTER COLUMN "organizerId" SET NOT NULL;

ALTER TABLE orders
  ALTER COLUMN "organizerId" SET NOT NULL;
```

Unique index untuk `commission_transactions.orderId`, `payout_allocations.orderId`, dan `webhook_events.dedupeKey` sudah dibuat oleh `@unique` di Prisma.

### 6.6 Backfill & urutan migrasi

1. Buat tabel/enum baru (migration 1). `events.organizerId` dan `orders.organizerId` masih **nullable**.
2. Buat satu `organizers` demo dari user `EVENT_ORGANIZER` yang ada; jadikan user itu `OWNER` di `organizer_members`; buat satu rekening demo berstatus `PENDING`.
3. Isi `events.organizerId` dari organizer demo; isi `orders.organizerId` dari `events.organizerId`.
4. Set `NOT NULL` untuk kedua kolom (migration 2).
5. Buat `commission_rules` global 3% (`300 bps`) yang aktif.
6. Untuk event `PUBLISHED` lama, isi `commissionRateBps = 300` agar snapshot konsisten.
7. Untuk order `PAID` lama: isi `commission_transactions` dan ledger (disarankan untuk data demo). Untuk data produksi, tandai sebagai legacy dan jangan hitung ulang.
8. Tambahkan permission baru dan mapping role di seed.

Catatan enum PostgreSQL:

```sql
ALTER TYPE "EventStatus" ADD VALUE 'PENDING_REVIEW';
ALTER TYPE "EventStatus" ADD VALUE 'REJECTED';
```

Jalankan sebagai migration terpisah; jangan digabung dengan transaksi besar.

### 6.7 Kamus data delta

| Tabel | Catatan penting |
|---|---|
| `organizers` | Tenant EO. Event, voucher, laporan, payout selalu discope ke sini. |
| `organizer_members` | Keanggotaan user di EO. `OWNER` hanya satu per organizer (validasi aplikasi). |
| `organizer_bank_accounts` | Rekening tujuan payout. Hanya satu `isPrimary` per organizer. |
| `commission_rules` | Aturan komisi. `rateBps` 300 = 3%. Snapshot ke `events.commissionRateBps` saat approve. |
| `commission_transactions` | Satu baris per order. `baseAmount = subtotal - discountAmount`. |
| `financial_ledger` | Append-only. Saldo EO = `SUM(amount)` per `organizerId`; tidak ada kolom saldo. |
| `payouts` | Satu payout aktif per event. `netAmount` tidak boleh melebihi saldo ledger. |
| `payout_allocations` | Satu order hanya boleh masuk satu payout (`orderId` unik). |
| `refunds` | Refund penuh per order untuk v1. `commissionReversalAmount` dihitung proporsional. |
| `webhook_events` | `dedupeKey` unik mencegah webhook Midtrans diproses dua kali. |
