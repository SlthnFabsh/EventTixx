# Rencana Marketplace EO — EventTixx

Status: **Fase 7 selesai** — workspace EO/admin sudah tersedia, fee pembeli dihapus, dan alur komisi/payout/refund/approval dapat diuji end-to-end.
Tanggal: 2026-12-12.
Dokumen terkait: `docs/ERD.md` §6 (skema delta) dan `docs/FLOW.md` §11 (diagram alur).

---

## 1. Keputusan yang sudah dikunci

| Aspek | Keputusan |
|---|---|
| Model bisnis | Commission-based ticketing marketplace |
| Penyelenggara | Organizer/EO sebagai tenant |
| Pembuatan event | EO membuat sendiri, admin approve sebelum terbit |
| Komisi | 3% (`300 bps`) dari penjualan tiket setelah diskon voucher |
| Biaya aktivasi | Tarif tetap Gate System dan akun Gate tambahan; kuota tiket tidak memengaruhi harga |
| Penanggung komisi | EO |
| Biaya gateway | Potongan terpisah dari hak EO |
| Fee pembeli | Tidak ada; pembeli bayar harga tiket saja |
| Gateway | Tetap Midtrans Snap |
| Pembagian uang | Dicatat di ledger internal, bukan split di gateway |
| Pencairan | Manual admin setelah event selesai + rekonsiliasi |
| Refund | Penuh per order + pembalikan komisi |
| Pengawasan keuangan | Admin (permission `payout.approve`) |

---

## 2. Model bisnis singkat

Platform adalah **penyedia layanan ticketing**, bukan pengelola konser. EO bertanggung jawab atas event dan operasionalnya; platform menyediakan katalog, checkout, tiket, QR, gate scan, dan pencatatan keuangan.

Pendapatan platform = komisi dari tiket terjual. Biaya gateway adalah biaya pass-through yang dipotong dari hak EO dan dicatat terpisah.

---

## 3. Rumus uang

```text
S = subtotal tiket (unitPrice × qty)
V = diskon voucher (ditanggung EO)
P = diskon poin (ditanggung platform)
C = komisi = floor((S - V) × rateBps / 10000)
G = biaya gateway (aktual/estimasi, ditanggung EO)

Hak EO      = (S - V) - C - G
Pembeli bayar = S - V - P
```

| Ketentuan | Aturan |
|---|---|
| Dasar komisi | Harga tiket setelah diskon voucher |
| Diskon poin | Tidak mengurangi dasar komisi; platform yang menanggung |
| Tiket gratis | Tidak dikenakan komisi |
| Pembulatan | `floor` ke rupiah; sisa milik EO |
| Refund | Komisi dibalik proporsional; gateway fee tidak dibalik kecuali provider mengembalikannya |
| Payout | Tidak boleh melebihi saldo ledger |

Contoh 1.000 tiket × Rp100.000, komisi 3%, gateway 2%:

| Komponen | Jumlah |
|---|---|
| Penjualan (S) | Rp100.000.000 |
| Komisi (C) | Rp3.000.000 |
| Gateway (G) | Rp2.000.000 |
| Hak EO | Rp95.000.000 |

Refund Rp10.000.000:

| Komponen | Jumlah |
|---|---|
| Penjualan setelah refund | Rp90.000.000 |
| Komisi baru (3%) | Rp2.700.000 |
| Komisi dibalik | Rp300.000 |
| Hak EO setelah refund | Rp85.300.000 |

---

## 4. Yang berubah dari sistem sekarang

| Area | Sekarang | Marketplace |
|---|---|---|
| Pemilik event | `events.createdById` (user) | `events.organizerId` (EO) |
| Status event | DRAFT → PUBLISHED langsung | DRAFT → PENDING_REVIEW → PUBLISHED/REJECTED |
| Scope pengelolaan | User pemilik event | Anggota organizer |
| Checkout | Service fee 2,5% + pajak 10% | 0; harga tiket saja |
| Settlement | Order PAID, tiket dibuat | Tambah komisi + ledger |
| Payout | Belum ada | Payout per event setelah selesai |
| Refund | Manual/belum ada | Tabel refund + reversal komisi |
| Dashboard | Admin monitoring read-only | Admin approval + finance; EO finance |

---

## 5. Yang tidak berubah

- Auth, refresh token, RBAC, dan permission existing.
- Reservasi stok atomik dan cron expiry order.
- Pembuatan tiket, QR token, email tiket, dan halaman tiket.
- Gate scan dan statistik kehadiran.
- Katalog publik dan detail event.
- Integrasi Midtrans Snap dan verifikasi signature webhook.

---

## 6. Alur utama

Lihat `docs/FLOW.md` §11:

1. Onboarding EO dan persetujuan event.
2. Checkout → settlement → ledger.
3. Event selesai → payout.
4. Refund → reversal.
5. State machine payout, refund, dan event.

---

## 7. Fase implementasi

| Fase | Isi | Selesai jika |
|---|---|---|
| 0 | Dokumen ERD delta, FLOW, keputusan | Dokumen disetujui |
| 1 | Schema, migration, seed, backfill | `prisma validate` + migrate lolos |
| 2 | Onboarding EO, rekening, tenant scoping | EO A tidak bisa melihat event EO B |
| 3 | Approval event + snapshot komisi | EO tidak bisa publish sendiri |
| 4 | Komisi + ledger saat settlement | Saldo ledger = hak EO |
| 5 | Payout: eligibility, request, approve, mark paid | Satu event hanya satu payout aktif |
| 6 | Refund + reversal + pembatalan event | Komisi dan tiket ikut terkoreksi |
| 7 | UI workspace EO/admin, hapus fee checkout, test | Test komisi/payout/refund/approval lulus |

### Endpoint hasil Fase 2

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/v1/auth/register/organizer` | publik | Buat user `EVENT_ORGANIZER` + organizer `PENDING` + membership `OWNER` |
| GET | `/api/v1/manage/organizer` | `organizer.manage` | Profil organizer, anggota, rekening milik EO sendiri |
| PATCH | `/api/v1/manage/organizer` | `organizer.manage` | Ubah nama, deskripsi, logo, kontak |
| GET/POST | `/api/v1/manage/organizer/bank-accounts` | `bank_account.manage` | Daftar dan tambah rekening (status `PENDING`) |
| PATCH/DELETE | `/api/v1/manage/organizer/bank-accounts/:bankAccountId` | `bank_account.manage` | Ubah/hapus rekening; ubah detail mengembalikan status ke `PENDING` |
| GET/POST | `/api/v1/manage/organizer/members` | `organizer.manage` | Daftar dan tambah anggota (owner saja) |
| PATCH/DELETE | `/api/v1/manage/organizer/members/:userId` | `organizer.manage` | Ubah peran/keluarkan anggota; owner terakhir tidak bisa dihapus |
| GET | `/api/v1/admin/organizers` | `organizer.view_all` | Daftar organizer + filter status/pencarian |
| GET | `/api/v1/admin/organizers/:organizerId` | `organizer.view_all` | Detail organizer, anggota, rekening |
| PATCH | `/api/v1/admin/organizers/:organizerId` | `organizer.verify` | Set status `PENDING`/`VERIFIED`/`SUSPENDED` |
| PATCH | `/api/v1/admin/organizers/:organizerId/bank-accounts/:bankAccountId` | `bank_account.verify` | Verifikasi/tolak rekening |

Aturan scoping: `events` dan `vouchers` difilter lewat `organizerId` yang berasal dari `organizer_members` user dengan peran `OWNER`/`MANAGER` dan organizer berstatus `VERIFIED`. Super admin tidak dibatasi. User `EVENT_ORGANIZER` yang belum punya organizer terverifikasi tidak bisa membuat event (`ORGANIZER_REQUIRED`).

### Endpoint hasil Fase 3

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/v1/manage/events/:eventId/submit` | `event.update` | `DRAFT`/`REJECTED` → `PENDING_REVIEW`; wajib organizer `VERIFIED`, rekening utama `VERIFIED`, dan minimal satu kategori aktif |
| GET | `/api/v1/admin/events` | `event.approve` | Daftar event + filter `status`/`q` untuk antrean review |
| POST | `/api/v1/admin/events/:eventId/approve` | `event.approve` | `PENDING_REVIEW` → `PUBLISHED`, isi `reviewedAt`/`reviewedById`, snapshot `commissionRateBps` |
| POST | `/api/v1/admin/events/:eventId/reject` | `event.approve` | `PENDING_REVIEW` → `REJECTED` + `reviewNote` wajib (5–1000 karakter) |

Aturan Fase 3:

- EO tidak bisa set `PUBLISHED` lewat `PATCH /manage/events/:id` (`EVENT_APPROVAL_REQUIRED`).
- Jadwal event (`startAt`/`endAt`) hanya bisa diubah saat event `DRAFT`/`REJECTED`; setelah `PUBLISHED`/`ONGOING` dikunci (`EVENT_SCHEDULE_LOCKED`). Jadwal penjualan kategori (`saleStartAt`/`saleEndAt`) juga dikunci setelah event terbit (`CATEGORY_SALE_WINDOW_LOCKED`). Perubahan status manual (`Mulai event`/`Selesaikan event`) tetap boleh.
- Event berstatus `PENDING_REVIEW` tidak bisa diubah dan kategorinya tidak bisa ditambah/dinonaktifkan (`EVENT_UNDER_REVIEW`).
- Revisi setelah ditolak: `REJECTED` → `PATCH status=DRAFT` → submit ulang; `reviewNote` lama dibersihkan saat submit.
- Snapshot komisi memilih aturan aktif dengan urutan prioritas `EVENT` → `ORGANIZER` → `GLOBAL`, lalu fallback 300 bps. Tarif awal 3% disalin ke `events.commissionRateBps` saat event disetujui; komisi dihitung dari penjualan tiket setelah diskon voucher.
- UI: tombol "Publikasikan" di workspace EO diganti "Ajukan review" (dan "Ajukan review ulang" untuk event `REJECTED`), memanggil endpoint submit. Sejak Fase 7 workspace EO/admin lengkap ada di sub-route `/workspace/*`.

### Endpoint hasil Fase 4

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/v1/manage/finance/summary` | `finance.view_own` | Saldo ledger organizer (`SUM(amount)`), total per `entryType`, dan 20 entri terakhir |

Aturan Fase 4:

- Settlement menulis `commission_transactions` dan `financial_ledger` di dalam transaksi webhook yang sama dengan pembuatan tiket, jadi komisi dan tiket tidak bisa terpisah.
- Dasar komisi `subtotal - discountAmount`; poin tidak mengurangi dasar karena ditanggung platform; tiket gratis tidak dikenakan komisi.
- Entri ledger per order: `SALE +base`, `COMMISSION -C`, `GATEWAY_FEE -G` (entri nol tidak ditulis karena constraint `chk_ledger_amount`).
- Biaya gateway `G = 0` saat settlement; admin mengisi biaya aktual dari mutasi Midtrans saat rekonsiliasi payout (Fase 5).
- Idempotensi lewat `commission_transactions.orderId` unik; settlement kedua untuk order yang sama dilewati.
- Backfill: `node prisma/backfill-finance.js` memproses order `PAID` yang belum punya komisi. Hasil 2026-12-12: 5 order, komisi Rp222.500, hak EO Rp4.227.500, sama dengan saldo ledger.

### Endpoint hasil Fase 5

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/v1/manage/finance/summary?eventId=` | `finance.view_own` | Ringkasan organizer/event: saldo ledger, dana tertahan pada payout aktif, saldo tersedia, dan payout aktif |
| GET | `/api/v1/manage/finance/payouts` | `finance.view_own` | Daftar payout organizer (50 terbaru) |
| GET | `/api/v1/manage/finance/payouts/:payoutId/transfer-proof` | `finance.view_own` | Bukti transfer payout milik organizer yang sedang login |
| POST | `/api/v1/manage/finance/payouts` | `payout.request` | Ajukan payout untuk satu event; membuat `payouts` + `payout_allocations` |
| GET | `/api/v1/admin/payouts/summary` | `payout.approve` | Total dana dan jumlah payout yang tertahan serta yang menunggu keputusan |
| GET | `/api/v1/admin/payouts` | `payout.approve` | Antrean payout dengan filter status, organizer, event, dan kode |
| GET | `/api/v1/admin/payouts/:payoutId` | `payout.approve` | Detail payout + alokasi per order |
| GET | `/api/v1/admin/payouts/:payoutId/transfer-proof` | `payout.approve` | Bukti transfer payout |
| POST | `/api/v1/admin/payouts/:payoutId/approve` | `payout.approve` | `REQUESTED`/`UNDER_REVIEW` → `APPROVED` |
| POST | `/api/v1/admin/payouts/:payoutId/reject` | `payout.approve` | → `REJECTED` + alasan; alokasi order dilepas |
| POST | `/api/v1/admin/payouts/:payoutId/mark-paid` | `payout.approve` | `APPROVED` → `PAID`, wajib `providerRef` + foto bukti, tulis ledger `PAYOUT` negatif |

Aturan Fase 5:

- Syarat payout: event `FINISHED`, tidak ada order `PENDING`, tidak ada refund terbuka, rekening utama `VERIFIED`, belum ada payout aktif, dan total hak EO > 0.
- `netAmount` = jumlah `organizerNetAmount` order `PAID` yang belum pernah dialokasikan; harus ≤ saldo ledger event (`PAYOUT_BALANCE_MISMATCH` bila tidak).
- Satu event hanya boleh punya satu payout aktif; dijaga indeks unik parsial `uq_payout_event_active` plus pengecekan di service.
- Saat payout berada pada `REQUESTED`, `UNDER_REVIEW`, `APPROVED`, atau `PROCESSING`, `netAmount` dihitung sebagai dana tertahan dan dikurangi dari saldo tersedia organizer/event.
- Transfer v1 tetap manual dari akun Midtrans ke rekening terverifikasi Event Organizer. `mark-paid` hanya mencatat transfer yang sudah berhasil, referensi, dan foto bukti; endpoint ini tidak mengirim dana. File bukti disimpan privat dan hanya dapat diambil Super Admin atau organizer pemilik payout.
- Payout ditolak melepas `payout_allocations` agar event bisa diajukan ulang; baris payout tetap ada sebagai riwayat.
- Belum ada batas waktu refund otomatis; kelayakan memakai status event dan refund terbuka (lihat open items).

### Endpoint hasil Fase 6

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/v1/orders/:orderId/refund-request` | `refund.request` | Customer pemilik order atau EO pengelola event mengajukan refund penuh |
| GET | `/api/v1/admin/refunds` | `refund.approve` | Antrean refund dengan filter status, organizer, event, dan kode |
| GET | `/api/v1/admin/refunds/:refundId` | `refund.approve` | Detail refund + payment + entri ledger |
| POST | `/api/v1/admin/refunds/:refundId/approve` | `refund.approve` | `REQUESTED` → `COMPLETED`: order `REFUNDED`, tiket `CANCELLED`, komisi `REVERSED`, ledger `REFUND` + `COMMISSION_REVERSAL` |
| POST | `/api/v1/admin/refunds/:refundId/reject` | `refund.approve` | → `REJECTED` + alasan pada `notes` |

Aturan Fase 6:

- Hanya order `PAID` yang bisa direfund; satu order hanya boleh punya satu refund aktif (`REFUND_ALREADY_EXISTS`).
- `refund.amount` = `order.totalAmount`, yaitu uang yang benar-benar dibayar pembeli. Untuk order sebelum Fase 7 nilainya masih termasuk service fee/pajak lama; order baru tidak lagi memungut fee.
- Dasar pembalikan ledger = `subtotal - discountAmount`; `C_rev = floor((base / base) × C) = C` untuk refund penuh. Gateway fee tidak dibalik.
- Poin yang dipakai dikembalikan ke member saat refund disetujui.
- Refund setelah payout `PAID` tetap diizinkan; saldo ledger event menjadi negatif dan menjadi offset pencairan berikutnya.
- Event dengan order `PAID` tidak bisa dibatalkan (`EVENT_HAS_PAID_ORDERS`); refund order tersebut lebih dulu.
- Migrasi baru `20261212170000_marketplace_refund_notes` menambah kolom `refunds.notes` untuk alasan penolakan.
- Pembatalan event massal oleh admin (refund semua order sekaligus) belum dibuat; masih manual per order.

---

## 8. Migrasi, backfill, dan rollback

Prinsip: **additive migration**. Jangan drop/rename kolom lama sampai alur baru stabil.

Urutan:

1. Buat tabel/enum baru; `events.organizerId` dan `orders.organizerId` masih nullable.
2. Buat organizer demo dari user `EVENT_ORGANIZER` yang ada; jadikan `OWNER`; buat rekening demo.
3. Backfill `events.organizerId` dan `orders.organizerId`.
4. Set `NOT NULL`.
5. Buat `commission_rules` global 3% (`300 bps`).
6. Isi `commissionRateBps` untuk event `PUBLISHED` lama.
7. Backfill komisi/ledger untuk order `PAID` lama (data demo), atau tandai legacy untuk produksi.

Rollback:

- `git checkout` hanya mengembalikan kode; database **tidak** ikut kembali.
- Jangan menjalankan `prisma migrate reset` di Aiven; itu menghapus seluruh data.
- Untuk kembali ke kondisi awal: restore dump/snapshot, atau gunakan database terpisah untuk eksperimen.
- Setelah revert kode, file migration baru hilang tetapi `_prisma_migrations` masih mencatatnya. Jangan langsung `prisma migrate dev`; Prisma bisa menawarkan reset.

---

## 9. Catatan gateway dan legal

- Midtrans Snap tetap dipakai untuk menagih pembeli. Dana masuk ke akun platform.
- Midtrans tidak menyediakan sub-account marketplace seperti XenPlatform. Karena itu pembagian uang dicatat di ledger internal, bukan di gateway.
- Payout v1 dilakukan manual oleh admin (transfer bank + bukti). Midtrans Iris atau Xendit Payout bisa ditambahkan nanti lewat adapter.
- Biaya gateway dicatat `0` saat settlement dan diisi aktual oleh admin saat rekonsiliasi payout, karena notifikasi Midtrans tidak memuat angka fee.
- Untuk transaksi nyata, gunakan penyedia yang berizin sesuai aktivitasnya. Jangan membuat sistem penyimpanan/pemindahan uang sendiri.
- Tahap proyek cukup memakai sandbox; kontrak dan onboarding akun pembayaran nyata bukan bagian dari tugas ini.

---

## 10. Open items

- Update `docs/PRD.md` ke versi marketplace (role matrix, business rules, dashboard).
- Kebijakan refund per event (batas waktu, pengecualian).
- Perlakuan pajak/PPN dan apakah masuk ke harga tiket.
- Role `FINANCE_ADMIN` terpisah atau cukup permission `payout.approve` di `SUPER_ADMIN`.
- Halaman rekonsiliasi admin (order PAID tanpa ledger, refund tanpa reversal).
- Upload bukti transfer payout.

---

## 11. Progress

- [x] Fase 1 — schema delta, migration `20261212090000_marketplace_phase1`, seed organizer demo + rekening + aturan komisi, backfill `events.organizerId` dan `orders.organizerId`
- [x] Fase 2 — tenant scoping event/voucher ke `organizerId`, endpoint `/manage/organizer` (profil, rekening, anggota), endpoint admin verifikasi organizer & rekening, `POST /auth/register/organizer`
- [x] Fase 3 — submit/approve/reject event, guard `PENDING_REVIEW`, antrean review admin, snapshot `commissionRateBps` saat approve
- [x] Fase 4 — komisi + ledger saat settlement, endpoint saldo EO, backfill order `PAID` lama
- [x] Fase 5 — payout: kelayakan event, pengajuan EO, approve/reject admin, mark paid + ledger `PAYOUT`, pelepasan alokasi saat ditolak
- [x] Fase 6 — refund penuh per order, pembalikan komisi, tiket `CANCELLED`, guard pembatalan event
- [x] Fase 7 — UI workspace EO/admin (profil, rekening, anggota, keuangan, antrean organizer/event/payout/refund), pendaftaran organizer, hapus fee checkout, test integrasi
- [ ] Fase 8 — pengajuan refund dari sisi pembeli/EO (butuh `orderId` di payload order publik), halaman rekonsiliasi, bukti transfer payout

> Catatan Fase 7: `calculateCheckoutPrice` tidak lagi membaca `checkout_pricing_settings`; semua order baru menulis `serviceFeeAmount`, `localTaxAmount`, dan `protectionAmount` = 0. Migration data-only `20261213090000_remove_buyer_fees` menyetel baris lama ke 0. Order historis tetap menyimpan fee lamanya untuk audit. Halaman admin "Harga checkout" dihapus; endpoint `/admin/checkout-pricing` kini tidak dipakai UI dan menjadi kandidat penghapusan di fase berikutnya.
>
> Refund masih hanya dapat diajukan lewat API karena payload order publik (`orderCode`, tiket) belum memuat UUID order. Antrean approve/reject admin sudah tersedia di `/workspace/admin/refunds`.
