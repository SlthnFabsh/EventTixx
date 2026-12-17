# EventTixx Web

Frontend sederhana untuk mencoba alur pembelian tiket dengan backend EventTixx.

## Menjalankan lokal

1. Pastikan backend berjalan di `http://localhost:5000` dan database sudah memiliki event serta kategori tiket.
2. Pada `../backend/.env`, set `APP_URL=http://localhost:5173` agar halaman status dapat menerima redirect selesai dari Midtrans.
3. Jalankan backend dari terminal:

   ```powershell
   cd backend
   npm run dev
   ```

4. Jalankan frontend dari terminal lain:

   ```powershell
   cd frontend
   npm run dev
   ```

5. Buka alamat Vite yang ditampilkan, biasanya `http://localhost:5173`.

API menggunakan `http://localhost:5000` secara default. Jika backend berada di alamat lain, buat `frontend/.env.local` dan isi `VITE_API_URL` dengan base URL backend, misalnya `http://localhost:5000`.

## Alur tes

1. (Opsional) Masuk dari tombol **Masuk** di header, atau pilih **Daftar** di halaman masuk untuk membuat akun customer. Setelah daftar, tautan verifikasi dikirim ke email dan akun langsung dapat digunakan.
2. Setelah login, **Beranda** dan **Jelajahi Event** tetap tersedia. Menu **Profil** digunakan untuk mengubah nama/telepon, mengganti password, dan melihat tiket.
3. Pembelian tetap bisa dilanjutkan tanpa login.
4. Pilih event yang penjualannya aktif, lalu tekan **Beli tiket**.
5. Pilih kategori dan jumlah tiket, lalu isi nama, tanggal lahir, dan jenis kelamin setiap pengunjung serta email dan telepon pemesan.
6. Opsional, masukkan kode voucher yang masih berlaku. Harga akhir dihitung ulang oleh backend saat order dibuat.
7. Buat order dan tekan **Bayar sekarang** untuk membuka halaman pembayaran Midtrans.
8. Selesaikan pembayaran. Halaman status order memeriksa status ke Midtrans dan menampilkan tiket beserta QR setelah pembayaran terkonfirmasi.
9. Tekan **Cek status lagi** bila status belum berubah. Tombol **Kirim ulang email tiket** tersedia untuk mencoba SMTP pada order berstatus `PAID`.

## Area kerja berdasarkan role

- **Customer** tetap menggunakan Beranda, Jelajahi Event, Profil, dan checkout publik.
- **Super Admin** diarahkan ke `/workspace` untuk ringkasan transaksi, akun staff, event dan voucher, role dan permission, transaksi read-only, email log, audit log, serta pengaturan harga checkout. Pembayaran diproses otomatis, tidak ada tombol approve atau reject.
- **Event Organizer** melihat event yang dibuat oleh akunnya, membuat draft dan kategori tiket, mengubah status event, serta membuat voucher untuk event tersebut.
- **Gate Officer** hanya melihat event aktif yang ditugaskan kepadanya dan dapat memvalidasi kode tiket manual. Backend membatasi scan berdasarkan penugasan event.

Menu area kerja mengikuti permission dari login dan refresh. Backend tetap menjadi penentu akses untuk setiap API. Laporan penjualan per event belum memiliki route backend. Event Organizer dapat menugaskan atau mencabut Gate Officer lewat tombol **Atur Gate Officer** pada kartu event di `/workspace`. Daftar petugas aktif diambil dari `GET /api/v1/manage/gate-officers` (permission `event.update`).

Super Admin dapat mengatur service fee, pajak, dasar perhitungan pajak, dan opsi proteksi tiket dari **Pengaturan Harga**. Perubahan hanya berlaku untuk order baru.
Email verifikasi membutuhkan konfigurasi SMTP pada `backend/.env`. Tautan email membuka halaman `/verify-email`.

Catatan desain area kerja: memakai warna navy dan biru EventTixx yang sudah ada, dengan ENERGY 1, RHYTHM 2, dan MOTION 1. Kepadatan informasi ditujukan untuk tugas operasional, sedangkan gerak dibatasi pada state hover dan focus.

Checkout memerlukan migrasi Prisma baru. Untuk database development lokal, jalankan `npm run prisma:migrate` dari folder `backend`. Untuk database bersama atau production, tinjau dan cadangkan database terlebih dahulu, lalu terapkan migrasi yang sudah disetujui dengan `npx prisma migrate deploy` dari folder `backend`.

Pembayaran membutuhkan key Midtrans Sandbox yang valid. Agar webhook otomatis dapat diterima, endpoint backend harus bisa dijangkau dari internet melalui tunnel dan dikonfigurasi sebagai notification URL Midtrans. Tanpa tunnel, tombol sinkronisasi status tetap dapat meminta status transaksi ke Midtrans. Pengiriman email membutuhkan konfigurasi SMTP pada `backend/.env`.
