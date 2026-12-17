import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { Modal } from '../components/modal'
import { applyOrganizer } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'

const successNotice =
  'Pengajuan organizer terkirim dan sedang ditinjau admin. Kami akan mengabari lewat email setelah pengajuanmu diverifikasi.'

const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.28)]'

const stageClass = 'min-h-[calc(100vh-120px)] bg-[#f4f8fc] py-10 pb-16 [@media(max-width:600px)]:py-6 [@media(max-width:600px)]:pb-12'
const containerClass = 'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const stateCardClass =
  'mx-auto w-full max-w-[620px] rounded-lg border border-line bg-white px-[30px] py-[34px] text-left [@media(max-width:600px)]:px-5 [@media(max-width:600px)]:py-6'
const stateTitleClass =
  'mb-[10px] mt-[14px] text-[clamp(22px,2.4vw,27px)] font-[650] leading-[1.25] tracking-[-0.02em] text-brand-navy'
const stateTextClass = 'mb-2 mt-0 text-[13.5px] leading-[1.6] text-secondary'
const statusTagClass = 'inline-flex rounded-[6px] bg-[#fff4dc] px-[10px] py-1 text-[11px] font-semibold text-[#8d5c08]'
const statusTagMutedClass = 'inline-flex rounded-[6px] bg-[#eef2f6] px-[10px] py-1 text-[11px] font-semibold text-[#536274]'
const stateActionsClass = 'mt-5 flex flex-wrap gap-[10px]'
const primaryButtonClass =
  'inline-flex min-h-[42px] items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white no-underline transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60'
const statePrimaryButtonClass = `${primaryButtonClass} min-h-11 [@media(max-width:600px)]:w-full ${focusRing}`
const outlineButtonClass = `inline-flex min-h-11 items-center justify-center rounded-[6px] border border-brand-border bg-white px-[18px] text-[13px] font-semibold text-brand-navy no-underline hover:bg-brand-light [@media(max-width:600px)]:w-full ${focusRing}`
const inputClass =
  'min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]'

function TermsContent() {
  return (
    <div className="grid gap-[18px] [&_h3]:mb-2 [&_h3]:mt-0 [&_h3]:text-[14px] [&_h3]:font-semibold [&_h3]:text-brand-navy [&_ul]:m-0 [&_ul]:grid [&_ul]:list-disc [&_ul]:gap-[6px] [&_ul]:pl-[18px] [&_ul]:text-[12.5px] [&_ul]:leading-[1.6]">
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
            EventTixx memungut komisi 3% dari harga tiket setelah diskon voucher. Pembeli tidak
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
  const { user, syncProfile, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const locationState = location.state as { organizationName?: string; message?: string } | null
  const initialOrganizationName =
    typeof locationState?.organizationName === 'string'
      ? locationState.organizationName
      : user?.role === 'EVENT_ORGANIZER'
        ? user.name
        : ''
  const [organizerName, setOrganizerName] = useState(
    initialOrganizationName,
  )
  const [organizerPhone, setOrganizerPhone] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const handleCreateSeparateAccount = async () => {
    let message: string | undefined
    try {
      await signOut()
    } catch (cause) {
      message = `Sesi lokal sudah ditutup, tetapi server gagal mencatat logout: ${getErrorMessage(cause)}`
    }
    navigate('/register/organizer', {
      replace: true,
      state: {
        from: '/daftar-organizer',
        ...(message ? { message } : {}),
      },
    })
  }

  if (!user) {
    return <Navigate to="/register/organizer" state={{ from: '/daftar-organizer' }} replace />
  }

  if (isOrganizerActive(user)) {
    return <Navigate to="/workspace" replace />
  }

  if (isOrganizerPending(user)) {
    return (
      <div className={stageClass}>
        <div className={containerClass}>
          <div className={stateCardClass}>
            <span className={statusTagClass}>Organizer • Menunggu verifikasi</span>
            <h1 className={stateTitleClass}>Pengajuan organizer sedang ditinjau admin</h1>
            <p className={stateTextClass}>
              {user.organizer?.name ? `Pengajuan untuk ${user.organizer.name} ` : 'Pengajuanmu '}
              sudah kami terima. Kami akan mengabari lewat email setelah pengajuanmu diverifikasi.
            </p>
            <p className={`${stateTextClass} text-subtle`}>
              {user.role === 'CUSTOMER'
                ? 'Akun ini tetap dapat digunakan sebagai Customer selama pengajuan ditinjau.'
                : 'Akun Customer terpisah. Keluar lalu masuk dengan akun Customer untuk membeli tiket.'}
            </p>
            <div className={stateActionsClass}>
              <Link to="/" className={statePrimaryButtonClass}>
                Kembali ke Beranda
              </Link>
              <Link to="/kerjasama" className={outlineButtonClass}>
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
      <div className={stageClass}>
        <div className={containerClass}>
          <div className={stateCardClass}>
            <span className={statusTagMutedClass}>Organizer ditangguhkan</span>
            <h1 className={stateTitleClass}>Akun organizer sedang ditangguhkan</h1>
            <p className={stateTextClass}>
              Pengajuan baru belum bisa dikirim karena akun ini sudah terhubung dengan organizer yang
              ditangguhkan. Hubungi admin EventTixx untuk informasi lebih lanjut.
            </p>
            <div className={stateActionsClass}>
              <Link to="/" className={statePrimaryButtonClass}>
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (user.role === 'CUSTOMER') {
    return (
      <div className={stageClass}>
        <div className={containerClass}>
          <div className={stateCardClass}>
            <span className={statusTagClass}>Akun Event Organizer terpisah</span>
            <h1 className={stateTitleClass}>Buat akun khusus Event Organizer</h1>
            <p className={stateTextClass}>
              Akun Customer dan Event Organizer berdiri sendiri. Buat akun organizer dengan email
              berbeda; akun Customer ini tetap tersimpan dan bisa digunakan kembali setelah login.
            </p>
            <p className={`${stateTextClass} text-subtle`}>
              Jika organisasi lama masih terhubung ke akun Customer, minta Superadmin memindahkan
              kepemilikannya secara manual setelah akun organizer baru dibuat.
            </p>
            <div className={stateActionsClass}>
              <button
                type="button"
                className={statePrimaryButtonClass}
                onClick={handleCreateSeparateAccount}
              >
                Keluar dan Buat Akun Organizer
              </button>
              <Link to="/kerjasama" className={outlineButtonClass}>
                Kembali ke Halaman Kerjasama
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (user.role !== 'EVENT_ORGANIZER') {
    return <Navigate to="/workspace" replace />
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
    <div className={stageClass}>
      <div
        className={`mx-auto grid w-full max-w-[1080px] grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] items-start gap-6 px-5 [@media(max-width:900px)]:max-w-[620px] [@media(max-width:900px)]:grid-cols-1 [@media(max-width:640px)]:px-4`}
      >
        <aside className="rounded-lg bg-brand-navy px-7 py-8 text-white [@media(max-width:900px)]:px-[22px] [@media(max-width:900px)]:py-6">
          <span className="inline-block text-[11px] font-semibold uppercase tracking-[0.04em] text-brand">
            Kerjasama dengan EventTixx
          </span>
          <h2 className="mb-[18px] mt-[10px] text-[24px] font-[650] leading-[1.25] tracking-[-0.02em]">
            Jadi organizer EventTixx
          </h2>
          <ul className="m-0 grid list-none gap-3 p-0">
            <li className="relative pl-[18px] text-[13px] leading-[1.55] text-[#dbe7f5] before:absolute before:left-0 before:top-2 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand before:content-['']">
              Akun ini khusus Event Organizer dan terpisah dari akun Customer.
            </li>
            <li className="relative pl-[18px] text-[13px] leading-[1.55] text-[#dbe7f5] before:absolute before:left-0 before:top-2 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand before:content-['']">
              Dashboard organizer terbuka setelah pengajuan disetujui.
            </li>
            <li className="relative pl-[18px] text-[13px] leading-[1.55] text-[#dbe7f5] before:absolute before:left-0 before:top-2 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand before:content-['']">
              Kabar verifikasi dikirim ke email {user.email}.
            </li>
            <li className="relative pl-[18px] text-[13px] leading-[1.55] text-[#dbe7f5] before:absolute before:left-0 before:top-2 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand before:content-['']">
              Komisi platform 3% dari harga tiket, pembeli tidak dikenakan biaya tambahan.
            </li>
          </ul>
          <Link
            to="/kerjasama"
            className="mt-5 inline-flex min-h-11 items-center text-[13px] font-semibold text-white underline underline-offset-[3px] hover:text-brand"
          >
            Pelajari skema kerjasama
          </Link>
        </aside>

        <section
          className="rounded-lg border border-line bg-white px-[30px] py-8 [@media(max-width:600px)]:px-5 [@media(max-width:600px)]:py-6"
          aria-labelledby="apply-title"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-brand-deep">
            Pengajuan organizer
          </span>
          <h1
            id="apply-title"
            className="mb-[6px] mt-2 text-[clamp(22px,2.4vw,28px)] font-[650] tracking-[-0.02em] text-brand-navy"
          >
            Lengkapi profil organisasi
          </h1>
          <p className="mb-5 mt-0 text-[13px] leading-[1.55] text-subtle">
            Akun Event Organizer sudah dibuat. Lengkapi data organisasi untuk ditinjau admin sebelum
            dashboard organizer terbuka.
          </p>

          {error && (
            <div
              className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]"
              role="alert"
            >
              {error}
            </div>
          )}

          <form className="flex flex-col gap-[15px]" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-[5px]">
              <label htmlFor="apply-org-name" className="text-xs font-medium text-primary">
                Nama perusahaan / organisasi
              </label>
              <div className="relative flex items-center">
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
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex flex-col gap-[5px]">
              <label htmlFor="apply-org-phone" className="text-xs font-medium text-primary">
                Telepon organizer <span className="font-normal text-subtle">(opsional)</span>
              </label>
              <div className="relative flex items-center">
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
                  className={inputClass}
                />
              </div>
            </div>

            <div className="flex items-start gap-[10px] rounded-[8px] border border-line bg-[#f9fbfd] px-[14px] py-3 text-[12.5px] leading-[1.55] text-secondary">
              <input
                id="apply-terms-checkbox"
                type="checkbox"
                checked={acceptedTerms}
                onChange={(event) => setAcceptedTerms(event.target.checked)}
                className="mt-px h-[18px] w-[18px] flex-none accent-[var(--brand-deep)]"
              />
              <span>
                <label htmlFor="apply-terms-checkbox" className="cursor-pointer font-normal text-inherit">
                  Saya telah membaca dan menyetujui{' '}
                </label>
                <button
                  type="button"
                  className={`inline cursor-pointer border-0 bg-transparent p-0 text-left [font:inherit] font-semibold text-brand-deep underline underline-offset-2 hover:text-brand-deep-hover ${focusRing}`}
                  onClick={() => setTermsOpen(true)}
                >
                  Syarat &amp; Ketentuan dan Kebijakan Privasi EventTixx
                </button>
              </span>
            </div>

            <button
              className={`${primaryButtonClass} mt-[6px] ${focusRing}`}
              type="submit"
              disabled={!acceptedTerms || submitting}
            >
              {submitting ? 'Mengirim pengajuan...' : 'Kirim Pengajuan Organizer'}
            </button>
          </form>

          <div className="mt-[18px] flex flex-col gap-[6px] text-center">
            <p className="m-0 text-xs">
              <Link to="/" className="text-subtle no-underline hover:text-ink hover:underline">
                Kembali ke beranda
              </Link>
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
          <div className="mt-[18px] flex justify-end">
            <button
              type="button"
              className={`${primaryButtonClass} min-h-11 [@media(max-width:600px)]:w-full ${focusRing}`}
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
