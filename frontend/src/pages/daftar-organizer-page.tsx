import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { Modal } from '../components/modal'
import { applyOrganizer } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'

const successNotice =
  'Pengajuan organizer terkirim dan sedang ditinjau admin. Kami akan mengabari lewat email setelah pengajuanmu diverifikasi.'

function TermsContent() {
  return (
    <div className="terms-content">
      <section>
        <h3>Syarat &amp; Ketentuan Organizer</h3>
        <ul>
          <li>
            Data organizer yang kamu kirim akan ditinjau admin sebelum akun organizer aktif dan
            dashboard organizer dapat diakses.
          </li>
          <li>
            Organizer bertanggung jawab atas informasi event yang diterbitkan, termasuk jadwal,
            venue, harga tiket, kuota, dan pelaksanaan event.
          </li>
          <li>
            Setiap event baru tayang setelah melewati peninjauan admin.
          </li>
          <li>
            EventTixx memungut komisi 5% dari harga tiket setelah diskon voucher. Pembeli tidak
            dikenakan biaya tambahan di luar harga tiket.
          </li>
          <li>
            Dana hasil penjualan dicairkan secara manual oleh admin setelah event selesai dan
            rekonsiliasi transaksi rampung.
          </li>
          <li>
            Refund dilakukan penuh untuk satu order dan mengurangi saldo organizer sebesar komisi
            yang sebelumnya dicatat.
          </li>
          <li>
            Pelanggaran terhadap ketentuan ini dapat menyebabkan penangguhan akun organizer.
          </li>
        </ul>
      </section>

      <section>
        <h3>Kebijakan Privasi</h3>
        <ul>
          <li>
            Nama, email, dan nomor telepon digunakan untuk verifikasi akun, komunikasi status
            pengajuan, dan kebutuhan operasional event.
          </li>
          <li>
            Email dipakai untuk mengirim kode OTP pendaftaran serta pemberitahuan status organizer.
          </li>
          <li>
            Data rekening organizer hanya digunakan untuk proses pencairan dana.
          </li>
          <li>
            Data pembayaran diproses melalui Midtrans Snap sesuai kebutuhan transaksi tiket.
          </li>
          <li>
            Kamu dapat memperbarui data profil dan keamanan akun melalui halaman pengaturan akun.
          </li>
        </ul>
      </section>
    </div>
  )
}

export function DaftarOrganizerPage() {
  const { user, syncProfile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const locationState = location.state as { organizationName?: string } | null
  const [organizerName, setOrganizerName] = useState(
    typeof locationState?.organizationName === 'string' ? locationState.organizationName : '',
  )
  const [organizerPhone, setOrganizerPhone] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (!user) {
    return <Navigate to="/register" state={{ from: '/daftar-organizer' }} replace />
  }

  if (isOrganizerActive(user) || user.role !== 'CUSTOMER') {
    return <Navigate to="/workspace" replace />
  }

  if (isOrganizerPending(user)) {
    return (
      <div className="apply-stage">
        <div className="lk-container">
          <div className="apply-state-card">
            <span className="apply-status-tag">Organizer • Menunggu verifikasi</span>
            <h1>Pengajuan organizer sedang ditinjau admin</h1>
            <p>
              {user.organizer?.name ? `Pengajuan untuk ${user.organizer.name} ` : 'Pengajuanmu '}
              sudah kami terima. Kami akan mengabari lewat email setelah pengajuanmu diverifikasi.
            </p>
            <p className="apply-state-note">
              Selama menunggu, kamu tetap bisa membeli tiket event sebagai customer.
            </p>
            <div className="apply-state-actions">
              <Link to="/" className="auth-submit-btn">
                Kembali ke Beranda
              </Link>
              <Link to="/kerjasama" className="apply-btn-outline">
                Lihat Halaman Kerjasama
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (user.organizer) {
    return (
      <div className="apply-stage">
        <div className="lk-container">
          <div className="apply-state-card">
            <span className="apply-status-tag apply-status-tag-muted">Organizer ditangguhkan</span>
            <h1>Akun organizer sedang ditangguhkan</h1>
            <p>
              Pengajuan baru belum bisa dikirim karena akun ini sudah terhubung dengan organizer yang
              ditangguhkan. Hubungi admin EventTixx untuk informasi lebih lanjut.
            </p>
            <div className="apply-state-actions">
              <Link to="/" className="auth-submit-btn">
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!acceptedTerms) {
      setError('Centang persetujuan Syarat & Ketentuan dan Kebijakan Privasi terlebih dahulu.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await applyOrganizer({
        name: organizerName.trim(),
        ...(organizerPhone.trim() ? { phone: organizerPhone.trim() } : {}),
        acceptedTerms: true,
      })
      await syncProfile().catch(() => undefined)
      navigate('/', { replace: true, state: { notice: successNotice } })
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="apply-stage">
      <div className="lk-container apply-shell">
        <aside className="apply-aside">
          <span className="apply-aside-kicker">Kerjasama dengan EventTixx</span>
          <h2>Jadi organizer EventTixx</h2>
          <ul className="apply-aside-list">
            <li>Akun customer kamu tetap aktif selama pengajuan ditinjau admin.</li>
            <li>Dashboard organizer terbuka setelah pengajuan disetujui.</li>
            <li>Kabar verifikasi dikirim ke email {user.email}.</li>
            <li>Komisi platform 5% dari harga tiket, pembeli tidak dikenakan biaya tambahan.</li>
          </ul>
          <Link to="/kerjasama" className="apply-aside-link">
            Pelajari skema kerjasama
          </Link>
        </aside>

        <section className="apply-card" aria-labelledby="apply-title">
          <span className="apply-card-kicker">Pengajuan organizer</span>
          <h1 id="apply-title">Ajukan akun organizer</h1>
          <p className="apply-card-subtitle">
            Isi data organizer. Pengajuan akan ditinjau admin sebelum dashboard organizer terbuka.
          </p>

          {error && (
            <div className="auth-notice notice-error" role="alert">
              {error}
            </div>
          )}

          <form className="auth-form-body" onSubmit={handleSubmit}>
            <div className="auth-input-group">
              <label htmlFor="apply-org-name">Nama perusahaan / organisasi</label>
              <div className="auth-input-wrapper">
                <input
                  id="apply-org-name"
                  type="text"
                  autoComplete="organization"
                  minLength={2}
                  maxLength={150}
                  placeholder="Contoh: Pestapora"
                  value={organizerName}
                  onChange={(event) => setOrganizerName(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="auth-input-group">
              <label htmlFor="apply-org-phone">
                Telepon organizer <span className="auth-label-opt">(opsional)</span>
              </label>
              <div className="auth-input-wrapper">
                <input
                  id="apply-org-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="08xxxxxxxxxx"
                  pattern="[0-9+]{8,20}"
                  title="Masukkan 8 sampai 20 angka atau tanda +."
                  value={organizerPhone}
                  onChange={(event) => setOrganizerPhone(event.target.value)}
                />
              </div>
            </div>

            <div className="apply-terms">
              <input
                id="apply-terms-checkbox"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
              />
              <span>
                <label htmlFor="apply-terms-checkbox">Saya telah membaca dan menyetujui </label>
                <button
                  type="button"
                  className="apply-terms-link"
                  onClick={() => setTermsOpen(true)}
                >
                  Syarat &amp; Ketentuan dan Kebijakan Privasi EventTixx
                </button>
              </span>
            </div>

            <button
              className="auth-submit-btn"
              type="submit"
              disabled={!acceptedTerms || submitting}
            >
              {submitting ? 'Mengirim pengajuan...' : 'Kirim Pengajuan Organizer'}
            </button>
          </form>

          <div className="auth-footer-links">
            <p className="auth-guest-link">
              <Link to="/">Kembali ke beranda</Link>
            </p>
          </div>
        </section>
      </div>

      {termsOpen && (
        <Modal
          titleId="terms-modal-title"
          title="Syarat & Ketentuan dan Kebijakan Privasi"
          onClose={() => setTermsOpen(false)}
        >
          <TermsContent />
          <div className="modal-actions">
            <button
              type="button"
              className="auth-submit-btn"
              onClick={() => setTermsOpen(false)}
            >
              Saya Mengerti
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
