# Brief Desain Frontend EventTixx

Dokumen ini bisa diberikan kepada AI agent di laptop lain sebagai konteks produk dan batasan desain. Backend EventTixx sudah tersedia; pekerjaan yang diminta dari agent pada tahap ini **hanya konsep desain dan palet warna**, bukan implementasi.

## Instruksi untuk AI agent

Pelajari brief ini, `docs/FLOW.md`, `backend/docs/GUIDE.md`, dan route/schema backend yang relevan. Jangan membaca atau menampilkan file `backend/.env`; file tersebut berisi konfigurasi privat.

**Jangan mengubah atau membuat file kode, menjalankan implementasi, memasang dependency, atau mengubah API/backend.** Berikan usulan desain dalam jawaban saja. Jangan mengarang endpoint atau data yang tidak didukung backend; tandai hal yang perlu dikonfirmasi.

Output yang diminta:

1. Konsep visual untuk FE EventTixx dan alasan konsep tersebut cocok untuk platform tiket event.
2. Palet warna dengan kode HEX dan peran tiap warna (brand/primary, secondary, background, surface, teks, border, sukses, peringatan, error, serta status pembayaran). Pastikan teks dan komponen penting mudah dibaca.
3. Gambaran singkat penerapan konsep dan warna pada halaman utama, detail event, checkout, tiket, serta dashboard operasional. Sertakan arahan mobile dan desktop.

Jangan memberikan source code, CSS, instruksi instalasi, atau perubahan API.

## Konteks produk

EventTixx adalah platform untuk menemukan event dan membeli tiket. Pengguna utamanya:

- **Pembeli/guest:** menemukan event, memilih kategori dan jumlah tiket, mengisi identitas, membayar, lalu menerima tiket dengan QR.
- **Member:** selain membeli tiket, dapat mengakses pesanan/tiket serta fitur akun, poin, dan voucher sesuai API yang tersedia.
- **Event organizer:** mengelola event, kategori tiket, staf, voucher, serta laporan penjualan.
- **Gate officer:** melihat event yang ditugaskan, memindai QR atau memasukkan kode tiket, dan melihat statistik check-in.
- **Super admin:** memantau dashboard, order/pembayaran, pengguna, role/permission, email log, dan audit log.

Utamakan pengalaman pembeli yang sederhana dan tepercaya. Dashboard operasional tetap perlu konsisten, tetapi boleh memiliki kepadatan informasi yang sesuai tugasnya.

## Cakupan halaman dan alur

### Alur pembeli — prioritas utama

1. **Beranda dan jelajah event:** sorotan event, pencarian/filter yang tersedia, kartu event, serta kondisi loading, kosong, dan gagal memuat.
2. **Detail event:** poster, judul, waktu, lokasi, deskripsi, kategori tiket, harga, ketersediaan, dan status penjualan (`UPCOMING`, `ON_SALE`, `SOLD_OUT`, `CLOSED`).
3. **Checkout guest:** pilih kategori/jumlah tiket dan isi nama, email, serta nomor telepon. Tampilkan ringkasan biaya dan validasi/error dengan jelas.
4. **Pembayaran:** tampilkan ringkasan order dan batas waktu pembayaran, lalu arahkan pengguna ke Midtrans Snap. Jangan menampilkan order sebagai lunas sebelum backend mengonfirmasi statusnya.
5. **Status order dan tiket:** dukung status menunggu pembayaran, berhasil, kedaluwarsa, gagal, dibatalkan, dan refund. Setelah `PAID`, tampilkan tiket, kode tiket, QR yang mudah dipindai, serta opsi kirim ulang email.
6. **Kondisi pemulihan:** sediakan cara yang jelas untuk cek status lagi, kembali ke event, atau menghubungi bantuan jika pembayaran/tiket tidak ditemukan.

### Modul operasional/member

- **Member:** profil, riwayat order/tiket, poin, dan voucher sesuai endpoint yang benar-benar tersedia.
- **Event organizer:** daftar dan pengelolaan event/kategori, staf, voucher, dan laporan penjualan.
- **Gate officer:** pemilihan event yang ditugaskan, layar pemindai QR, input kode tiket manual, hasil scan valid/ditolak/sudah digunakan, dan statistik.
- **Super admin:** ringkasan dashboard, order/pembayaran, pengguna, role/permission, email log, serta audit log.

Untuk cakupan route dan permission operasional, jadikan `docs/FLOW.md` dan route backend sebagai sumber kebenaran. Brief ini tidak meminta agent merancang endpoint baru.

## Kontrak backend yang perlu diperhatikan

- Base API default: `http://localhost:5000/api/v1`; frontend dapat menggantinya melalui `VITE_API_URL`.
- Bentuk respons umum: `{ success: true, data: ..., message: ... }`; error memiliki `success: false` dan objek `error`.
- Event publik:
  - `GET /events` mendukung `q`, `city`, `page`, dan `pageSize`.
  - `GET /events/:slug` menampilkan detail event dan kategori tiket.
- Checkout guest:
  - `POST /orders` menerima `eventId`, daftar `items` berisi `ticketCategoryId` dan `quantity`, `pointsToUse`, serta `buyer` (`name`, `email`, `phone`).
  - Order yang berhasil mengembalikan `orderCode`, `accessToken`, subtotal, diskon, total, poin, dan `expiresAt`.
- Pembayaran:
  - `POST /orders/:orderCode/pay` memulai transaksi Midtrans dan dapat mengembalikan `redirectUrl`.
  - `POST /orders/:orderCode/sync` meminta sinkronisasi status pembayaran.
  - Status order mencakup `PENDING`, `PAID`, `EXPIRED`, `FAILED`, `CANCELLED`, dan `REFUNDED`.
- Tiket:
  - `GET /tickets/by-token?token=<accessToken>` mengambil tiket guest setelah order berhak melihat tiket.
  - Data tiket mencakup `ticketCode`, `qrToken`, `status`, dan kategori.
  - `POST /orders/:orderCode/resend-email` mengirim ulang email tiket untuk order yang memenuhi syarat.
- Gate:
  - `POST /gate/scan` menerima `eventId` dan `qrToken`.
  - `POST /gate/scan-manual` menerima `eventId` dan `ticketCode`.

`accessToken` adalah kredensial akses order, bukan informasi untuk ditampilkan atau dibagikan. `qrToken` adalah payload untuk QR/check-in; desain sebaiknya menampilkan QR dan kode tiket, bukan nilai token mentah. Jangan menaruh credential Midtrans, SMTP, database, atau isi `.env` di FE maupun materi desain.

## Catatan handoff

Perubahan frontend yang ada di laptop asal belum termasuk commit backend yang dipush ke GitHub. Jika agent bekerja dari clone GitHub, gunakan brief ini dan backend sebagai acuan; jangan mengasumsikan prototype frontend lokal sudah tersedia di clone tersebut.
