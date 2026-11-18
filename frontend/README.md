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

1. Pilih event yang penjualannya aktif, lalu tekan **Beli tiket**.
2. Isi data pembeli dan buat order.
3. Tekan **Lanjut ke pembayaran**, lalu **Bayar di Midtrans**.
4. Selesaikan pembayaran Sandbox. Halaman status order akan memeriksa status ke Midtrans dan menampilkan tiket beserta QR yang dapat dipindai setelah pembayaran terkonfirmasi.
5. Tekan **Cek status lagi** bila status belum berubah. Tombol **Kirim ulang email tiket** tersedia untuk mencoba SMTP pada order berstatus `PAID`.

Pembayaran membutuhkan key Midtrans Sandbox yang valid. Agar webhook otomatis dapat diterima, endpoint backend harus bisa dijangkau dari internet melalui tunnel dan dikonfigurasi sebagai notification URL Midtrans. Tanpa tunnel, tombol sinkronisasi status tetap dapat meminta status transaksi ke Midtrans. Pengiriman email membutuhkan konfigurasi SMTP pada `backend/.env`.
