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
2. Pembelian tetap bisa dilanjutkan tanpa login.
3. Pilih event yang penjualannya aktif, lalu tekan **Beli tiket**.
4. Pilih kategori dan jumlah tiket, lalu isi nama, tanggal lahir, dan jenis kelamin setiap pengunjung serta email dan telepon pemesan.
5. Opsional, masukkan kode voucher yang masih berlaku. Harga akhir dihitung ulang oleh backend saat order dibuat.
6. Buat order dan tekan **Bayar sekarang** untuk membuka halaman pembayaran Midtrans.
7. Selesaikan pembayaran. Halaman status order memeriksa status ke Midtrans dan menampilkan tiket beserta QR setelah pembayaran terkonfirmasi.
8. Tekan **Cek status lagi** bila status belum berubah. Tombol **Kirim ulang email tiket** tersedia untuk mencoba SMTP pada order berstatus `PAID`.

Super Admin dapat mengatur service fee, pajak, dasar perhitungan pajak, dan opsi proteksi tiket dari **Pengaturan Harga**. Perubahan hanya berlaku untuk order baru.
Email verifikasi membutuhkan konfigurasi SMTP pada `backend/.env`. Tautan email membuka halaman `/verify-email`.

Checkout memerlukan migrasi Prisma baru. Untuk database development lokal, jalankan `npm run prisma:migrate` dari folder `backend`. Untuk database bersama atau production, tinjau dan cadangkan database terlebih dahulu, lalu terapkan migrasi yang sudah disetujui dengan `npx prisma migrate deploy` dari folder `backend`.

Pembayaran membutuhkan key Midtrans Sandbox yang valid. Agar webhook otomatis dapat diterima, endpoint backend harus bisa dijangkau dari internet melalui tunnel dan dikonfigurasi sebagai notification URL Midtrans. Tanpa tunnel, tombol sinkronisasi status tetap dapat meminta status transaksi ke Midtrans. Pengiriman email membutuhkan konfigurasi SMTP pada `backend/.env`.
