import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'

export function KerjasamaPage() {
  const { user } = useAuth()
  const organizerActive = isOrganizerActive(user)
  const organizerPending = isOrganizerPending(user)
  const ctaTarget = organizerActive
    ? '/workspace'
    : user
      ? '/daftar-organizer'
      : '/register/organizer'
  const ctaLabel = organizerActive
    ? 'Buka Organizer Dashboard'
    : organizerPending
      ? 'Lihat Status Pengajuan'
      : 'Daftar Menjadi Organizer'

  return (
    <div className="lk-partner">
      <section className="lk-partner-hero">
        <div className="lk-container lk-partner-hero-inner">
          <div className="lk-partner-hero-copy">
            <span className="lk-partner-kicker">Kerjasama dengan EventTixx</span>
            <h1>Selenggarakan eventmu, tiket dan pembayarannya kami bantu urus.</h1>
            <p>
              Ajukan akun organizer, terbitkan event setelah ditinjau admin, lalu pantau penjualan
              dan pencairan dana dari satu dashboard. Komisi platform 3% dari harga tiket, pembeli
              tidak dikenakan biaya tambahan.
            </p>
            <div className="lk-partner-hero-actions">
              <Link to={ctaTarget} className="lk-partner-btn lk-partner-btn-primary">
                {ctaLabel}
              </Link>
              <Link to="/events" className="lk-partner-btn lk-partner-btn-ghost">
                Lihat Event yang Tayang
              </Link>
            </div>
            {!user && (
              <p className="lk-partner-hero-note">
                Sudah punya akun Customer? Masuk dahulu untuk membuat akun Organizer terpisah.{' '}
                <Link to="/login" state={{ from: '/daftar-organizer' }}>
                  Masuk di sini
                </Link>
              </p>
            )}
          </div>

          <aside className="lk-partner-hero-panel" aria-label="Ringkasan skema kerjasama">
            <div className="lk-partner-fact">
              <span>Komisi platform</span>
              <strong>3%</strong>
              <p>Dihitung dari harga tiket setelah diskon voucher.</p>
            </div>
            <div className="lk-partner-fact">
              <span>Biaya tambahan pembeli</span>
              <strong>Rp0</strong>
              <p>Pembeli hanya membayar harga tiket yang tertera.</p>
            </div>
            <div className="lk-partner-fact">
              <span>Pencairan dana</span>
              <strong>Manual</strong>
              <p>Diproses admin setelah event selesai dan rekonsiliasi.</p>
            </div>
          </aside>
        </div>
      </section>

      <section className="lk-partner-section">
        <div className="lk-container lk-partner-flow">
          <div className="lk-partner-section-lead">
            <span className="lk-partner-kicker">Alur bergabung</span>
            <h2>Dari daftar akun sampai event tayang</h2>
            <p>
              Setiap pengajuan organizer diperiksa admin lebih dulu. Kamu akan menerima kabar lewat
              email di setiap perubahan status pengajuan.
            </p>
          </div>

          <ol className="lk-partner-steps">
            <li>
              <span className="lk-partner-step-num">01</span>
              <div>
                <h3>Buat akun Event Organizer</h3>
                <p>
                  Gunakan email berbeda dari akun Customer, verifikasi dengan OTP, lalu buat akun
                  Event Organizer menggunakan nama organisasi dan password.
                </p>
              </div>
            </li>
            <li>
              <span className="lk-partner-step-num">02</span>
              <div>
                <h3>Kirim pengajuan organizer</h3>
                <p>
                  Isi nama perusahaan atau organisasi dan nomor telepon, lalu setujui Syarat &amp; Ketentuan serta
                  Kebijakan Privasi. Pengajuan masuk ke antrean review admin.
                </p>
              </div>
            </li>
            <li>
              <span className="lk-partner-step-num">03</span>
              <div>
                <h3>Tunggu verifikasi admin</h3>
                <p>
                  Selama ditinjau, kamu tetap bisa membeli tiket sebagai customer. Begitu disetujui,
                  akun naik menjadi organizer dan email pemberitahuan dikirim ke alamatmu.
                </p>
              </div>
            </li>
            <li>
              <span className="lk-partner-step-num">04</span>
              <div>
                <h3>Kelola event di dashboard organizer</h3>
                <p>
                  Buat event, atur kategori tiket dan voucher, lalu pantau pesanan, refund, dan
                  saldo dari dashboard.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="lk-partner-section lk-partner-section-tint">
        <div className="lk-container lk-partner-split">
          <div>
            <span className="lk-partner-kicker">Di dalam dashboard</span>
            <h2>Yang kamu kelola setelah disetujui</h2>
            <ul className="lk-partner-checklist">
              <li>
                <strong>Event dan kategori tiket.</strong> Susun jadwal, venue, harga, dan kuota
                tiap kategori.
              </li>
              <li>
                <strong>Voucher diskon.</strong> Buat kode promo dan tentukan batas pemakaiannya.
              </li>
              <li>
                <strong>Rekening pencairan.</strong> Simpan rekening tujuan yang diverifikasi admin.
              </li>
              <li>
                <strong>Anggota tim.</strong> Tambahkan manager, finance, atau petugas gate dengan
                akses terpisah.
              </li>
              <li>
                <strong>Keuangan.</strong> Lihat saldo, ajukan pencairan, dan ikuti riwayat
                transaksi.
              </li>
            </ul>
          </div>

          <div className="lk-partner-finance">
            <span className="lk-partner-kicker">Alur dana</span>
            <h2>Dari pembayaran pembeli sampai dana cair</h2>
            <ol className="lk-partner-ledger">
              <li>
                <span>Pembeli bayar tiket</span>
                <p>
                  Pembayaran diproses lewat Midtrans Snap: QRIS, virtual account, kartu, atau
                  e-wallet.
                </p>
              </li>
              <li>
                <span>Komisi 3% dicatat</span>
                <p>
                  Komisi dihitung dari harga tiket setelah diskon voucher, lalu sisanya masuk saldo
                  organizer.
                </p>
              </li>
              <li>
                <span>Event selesai</span>
                <p>
                  Setelah event berakhir, admin mencocokkan transaksi dan menandai event selesai.
                </p>
              </li>
              <li>
                <span>Pencairan ke rekening</span>
                <p>
                  Organizer mengajukan pencairan, admin memverifikasi, lalu dana ditransfer ke
                  rekening terdaftar.
                </p>
              </li>
            </ol>
            <p className="lk-partner-finance-note">
              Refund bersifat penuh untuk satu order dan mengembalikan komisi yang sudah dicatat.
            </p>
          </div>
        </div>
      </section>

      <section className="lk-partner-cta">
        <div className="lk-container lk-partner-cta-inner">
          <div>
            <h2>Siap membuka penjualan tiket event berikutnya?</h2>
            <p>
              Ajukan organizer sekarang. Setelah diverifikasi admin, kamu bisa langsung membuat
              event pertama.
            </p>
          </div>
          <Link to={ctaTarget} className="lk-partner-btn lk-partner-btn-light">
            {ctaLabel}
          </Link>
        </div>
      </section>
    </div>
  )
}
