import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/auth-hook'
import { isOrganizerActive, isOrganizerPending } from '../features/auth/auth-session'
import { cn } from '../lib/cn'

const containerClass =
  'mx-auto w-full max-w-[var(--lk-max-width)] px-5 [@media(max-width:640px)]:px-4'
const kickerClass =
  'inline-block text-xs font-bold tracking-[0.04em] text-brand-deep uppercase'
const partnerBtnClass =
  'inline-flex min-h-12 items-center justify-center rounded-md px-[22px] text-center text-[14.5px] font-bold transition-[background,border-color,color] duration-150 focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2 [@media(max-width:600px)]:w-full'
const primaryBtnClass = cn(partnerBtnClass, 'bg-white text-brand-navy hover:bg-brand-light')
const ghostBtnClass = cn(
  partnerBtnClass,
  'border border-white/45 text-white hover:border-white hover:bg-white/12',
)
const lightBtnClass = cn(partnerBtnClass, 'bg-white text-brand-navy hover:bg-brand-light [@media(max-width:900px)]:w-full')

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
    <div className="bg-white">
      <section className="bg-[linear-gradient(135deg,#152955_0%,#1b3a6b_65%,#0b62a8_100%)] py-16 text-white [@media(max-width:900px)]:py-11 [@media(max-width:600px)]:py-10">
        <div
          className={cn(
            containerClass,
            'grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-center gap-12 [@media(max-width:900px)]:grid-cols-1 [@media(max-width:900px)]:gap-7',
          )}
        >
          <div>
            <span className={cn(kickerClass, 'text-brand')}>Kerjasama dengan EventTixx</span>
            <h1 className="mt-3 mb-4 text-[clamp(30px,4vw,46px)] leading-[1.15] font-[650] tracking-[-0.02em] [@media(max-width:600px)]:text-[clamp(26px,8vw,34px)]">
              Selenggarakan eventmu, tiket dan pembayarannya kami bantu urus.
            </h1>
            <p className="m-0 max-w-[560px] text-[15px] leading-[1.65] text-[#dbe7f5]">
              Ajukan akun organizer, terbitkan event setelah ditinjau admin, lalu pantau penjualan
              dan pencairan dana dari satu dashboard. Komisi platform 3% dari harga tiket, pembeli
              tidak dikenakan biaya tambahan.
            </p>
            <div className="mt-[26px] flex flex-wrap gap-3 [@media(max-width:600px)]:flex-col [@media(max-width:600px)]:items-stretch">
              <Link to={ctaTarget} className={primaryBtnClass}>
                {ctaLabel}
              </Link>
              <Link to="/events" className={ghostBtnClass}>
                Lihat Event yang Tayang
              </Link>
            </div>
            {!user && (
              <p className="mt-4 mb-0 text-[13px] leading-[1.55] text-[#cfe0f2]">
                Sudah punya akun Customer? Masuk dahulu untuk membuat akun Organizer terpisah.{' '}
                <Link
                  to="/login"
                  state={{ from: '/daftar-organizer' }}
                  className="font-semibold text-white underline underline-offset-2 focus-visible:[outline:3px_solid_rgba(11,98,168,0.28)] focus-visible:outline-offset-2"
                >
                  Masuk di sini
                </Link>
              </p>
            )}
          </div>

          <aside
            className="grid overflow-hidden rounded-lg border border-white/22 bg-[rgba(9,24,51,0.45)] [@media(max-width:900px)]:max-w-[560px]"
            aria-label="Ringkasan skema kerjasama"
          >
            <div className="grid gap-1 px-5 py-[18px]">
              <span className="text-xs font-medium text-[#b9d4ee]">Komisi platform</span>
              <strong className="text-[26px] font-[650] tracking-[-0.02em] text-white">3%</strong>
              <p className="m-0 text-[12.5px] leading-[1.5] text-[#dbe7f5]">
                Dihitung dari harga tiket setelah diskon voucher.
              </p>
            </div>
            <div className="grid gap-1 border-t border-white/16 px-5 py-[18px]">
              <span className="text-xs font-medium text-[#b9d4ee]">Biaya tambahan pembeli</span>
              <strong className="text-[26px] font-[650] tracking-[-0.02em] text-white">Rp0</strong>
              <p className="m-0 text-[12.5px] leading-[1.5] text-[#dbe7f5]">
                Pembeli hanya membayar harga tiket yang tertera.
              </p>
            </div>
            <div className="grid gap-1 border-t border-white/16 px-5 py-[18px]">
              <span className="text-xs font-medium text-[#b9d4ee]">Pencairan dana</span>
              <strong className="text-[26px] font-[650] tracking-[-0.02em] text-white">Manual</strong>
              <p className="m-0 text-[12.5px] leading-[1.5] text-[#dbe7f5]">
                Diproses admin setelah event selesai dan rekonsiliasi.
              </p>
            </div>
          </aside>
        </div>
      </section>

      <section className="bg-white py-[72px] [@media(max-width:900px)]:py-12 [@media(max-width:600px)]:py-10">
        <div
          className={cn(
            containerClass,
            'grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] items-start gap-12 [@media(max-width:900px)]:grid-cols-1 [@media(max-width:900px)]:gap-7',
          )}
        >
          <div>
            <span className={kickerClass}>Alur bergabung</span>
            <h2 className="mt-[10px] mb-3 text-[clamp(24px,2.8vw,32px)] leading-[1.2] font-[650] tracking-[-0.02em] text-brand-navy">
              Dari daftar akun sampai event tayang
            </h2>
            <p className="m-0 max-w-[420px] text-sm leading-[1.65] text-subtle">
              Setiap pengajuan organizer diperiksa admin lebih dulu. Kamu akan menerima kabar lewat
              email di setiap perubahan status pengajuan.
            </p>
          </div>

          <ol className="m-0 grid list-none border-t border-line p-0">
            <li className="grid grid-cols-[48px_minmax(0,1fr)] gap-4 border-b border-line py-5 [@media(max-width:600px)]:grid-cols-[36px_minmax(0,1fr)] [@media(max-width:600px)]:gap-[10px]">
              <span className="pt-[2px] text-[13px] font-bold tracking-[0.04em] text-brand-deep">01</span>
              <div>
                <h3 className="m-0 mb-[6px] text-base font-semibold text-brand-navy">Buat akun Event Organizer</h3>
                <p className="m-0 text-[13.5px] leading-[1.6] text-secondary">
                  Gunakan email berbeda dari akun Customer, verifikasi dengan OTP, lalu buat akun
                  Event Organizer menggunakan nama organisasi dan password.
                </p>
              </div>
            </li>
            <li className="grid grid-cols-[48px_minmax(0,1fr)] gap-4 border-b border-line py-5 [@media(max-width:600px)]:grid-cols-[36px_minmax(0,1fr)] [@media(max-width:600px)]:gap-[10px]">
              <span className="pt-[2px] text-[13px] font-bold tracking-[0.04em] text-brand-deep">02</span>
              <div>
                <h3 className="m-0 mb-[6px] text-base font-semibold text-brand-navy">Kirim pengajuan organizer</h3>
                <p className="m-0 text-[13.5px] leading-[1.6] text-secondary">
                  Isi nama perusahaan atau organisasi dan nomor telepon, lalu setujui Syarat &amp; Ketentuan serta
                  Kebijakan Privasi. Pengajuan masuk ke antrean review admin.
                </p>
              </div>
            </li>
            <li className="grid grid-cols-[48px_minmax(0,1fr)] gap-4 border-b border-line py-5 [@media(max-width:600px)]:grid-cols-[36px_minmax(0,1fr)] [@media(max-width:600px)]:gap-[10px]">
              <span className="pt-[2px] text-[13px] font-bold tracking-[0.04em] text-brand-deep">03</span>
              <div>
                <h3 className="m-0 mb-[6px] text-base font-semibold text-brand-navy">Tunggu verifikasi admin</h3>
                <p className="m-0 text-[13.5px] leading-[1.6] text-secondary">
                  Selama ditinjau, kamu tetap bisa membeli tiket sebagai customer. Begitu disetujui,
                  akun naik menjadi organizer dan email pemberitahuan dikirim ke alamatmu.
                </p>
              </div>
            </li>
            <li className="grid grid-cols-[48px_minmax(0,1fr)] gap-4 border-b border-line py-5 [@media(max-width:600px)]:grid-cols-[36px_minmax(0,1fr)] [@media(max-width:600px)]:gap-[10px]">
              <span className="pt-[2px] text-[13px] font-bold tracking-[0.04em] text-brand-deep">04</span>
              <div>
                <h3 className="m-0 mb-[6px] text-base font-semibold text-brand-navy">Kelola event di dashboard organizer</h3>
                <p className="m-0 text-[13.5px] leading-[1.6] text-secondary">
                  Buat event, atur kategori tiket dan voucher, lalu pantau pesanan, refund, dan
                  saldo dari dashboard.
                </p>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="bg-[#f4f8fc] py-[72px] [@media(max-width:900px)]:py-12 [@media(max-width:600px)]:py-10">
        <div
          className={cn(
            containerClass,
            'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-12 [@media(max-width:900px)]:grid-cols-1 [@media(max-width:900px)]:gap-7',
          )}
        >
          <div>
            <span className={kickerClass}>Di dalam dashboard</span>
            <h2 className="mt-[10px] mb-3 text-[clamp(24px,2.8vw,32px)] leading-[1.2] font-[650] tracking-[-0.02em] text-brand-navy">
              Yang kamu kelola setelah disetujui
            </h2>
            <ul className="m-0 grid list-none gap-[14px] p-0">
              <li className="relative pl-[18px] text-[13.5px] leading-[1.6] text-secondary before:absolute before:top-2 before:left-0 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand-deep before:content-['']">
                <strong className="font-semibold text-brand-navy">Event dan kategori tiket.</strong> Susun jadwal, venue, harga, dan kuota
                tiap kategori.
              </li>
              <li className="relative pl-[18px] text-[13.5px] leading-[1.6] text-secondary before:absolute before:top-2 before:left-0 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand-deep before:content-['']">
                <strong className="font-semibold text-brand-navy">Voucher diskon.</strong> Buat kode promo dan tentukan batas pemakaiannya.
              </li>
              <li className="relative pl-[18px] text-[13.5px] leading-[1.6] text-secondary before:absolute before:top-2 before:left-0 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand-deep before:content-['']">
                <strong className="font-semibold text-brand-navy">Rekening pencairan.</strong> Simpan rekening tujuan yang diverifikasi admin.
              </li>
              <li className="relative pl-[18px] text-[13.5px] leading-[1.6] text-secondary before:absolute before:top-2 before:left-0 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand-deep before:content-['']">
                <strong className="font-semibold text-brand-navy">Anggota tim.</strong> Tambahkan manager, finance, atau petugas gate dengan
                akses terpisah.
              </li>
              <li className="relative pl-[18px] text-[13.5px] leading-[1.6] text-secondary before:absolute before:top-2 before:left-0 before:h-[6px] before:w-[6px] before:rounded-full before:bg-brand-deep before:content-['']">
                <strong className="font-semibold text-brand-navy">Keuangan.</strong> Lihat saldo, ajukan pencairan, dan ikuti riwayat
                transaksi.
              </li>
            </ul>
          </div>

          <div className="rounded-lg border border-line bg-white p-7 [@media(max-width:900px)]:px-[18px] [@media(max-width:900px)]:py-[22px]">
            <span className={kickerClass}>Alur dana</span>
            <h2 className="mt-[10px] mb-3 text-[clamp(21px,2.2vw,25px)] leading-[1.2] font-[650] tracking-[-0.02em] text-brand-navy">
              Dari pembayaran pembeli sampai dana cair
            </h2>
            <ol className="mt-[18px] mb-0 grid list-none gap-4 p-0">
              <li className="grid gap-1 border-b border-line-light pb-4 last:border-b-0 last:pb-0">
                <span className="text-sm font-semibold text-brand-navy">Pembeli bayar tiket</span>
                <p className="m-0 text-[13px] leading-[1.55] text-secondary">
                  Pembayaran diproses lewat Midtrans Snap: QRIS, virtual account, kartu, atau
                  e-wallet.
                </p>
              </li>
              <li className="grid gap-1 border-b border-line-light pb-4 last:border-b-0 last:pb-0">
                <span className="text-sm font-semibold text-brand-navy">Komisi 3% dicatat</span>
                <p className="m-0 text-[13px] leading-[1.55] text-secondary">
                  Komisi dihitung dari harga tiket setelah diskon voucher, lalu sisanya masuk saldo
                  organizer.
                </p>
              </li>
              <li className="grid gap-1 border-b border-line-light pb-4 last:border-b-0 last:pb-0">
                <span className="text-sm font-semibold text-brand-navy">Event selesai</span>
                <p className="m-0 text-[13px] leading-[1.55] text-secondary">
                  Setelah event berakhir, admin mencocokkan transaksi dan menandai event selesai.
                </p>
              </li>
              <li className="grid gap-1 border-b border-line-light pb-4 last:border-b-0 last:pb-0">
                <span className="text-sm font-semibold text-brand-navy">Pencairan ke rekening</span>
                <p className="m-0 text-[13px] leading-[1.55] text-secondary">
                  Organizer mengajukan pencairan, admin memverifikasi, lalu dana ditransfer ke
                  rekening terdaftar.
                </p>
              </li>
            </ol>
            <p className="mt-[18px] mb-0 rounded-sm bg-brand-light px-[14px] py-3 text-[12.5px] leading-[1.55] text-brand-navy">
              Refund bersifat penuh untuk satu order dan mengembalikan komisi yang sudah dicatat.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-brand-navy py-12 text-white [@media(max-width:900px)]:py-12 [@media(max-width:600px)]:py-9">
        <div
          className={cn(
            containerClass,
            'flex items-center justify-between gap-7 [@media(max-width:900px)]:flex-col [@media(max-width:900px)]:items-start',
          )}
        >
          <div>
            <h2 className="m-0 mb-2 text-[clamp(22px,2.6vw,30px)] leading-[1.2] font-[650] tracking-[-0.02em] text-white">
              Siap membuka penjualan tiket event berikutnya?
            </h2>
            <p className="m-0 max-w-[560px] text-sm leading-[1.6] text-[#dbe7f5]">
              Ajukan organizer sekarang. Setelah diverifikasi admin, kamu bisa langsung membuat
              event pertama.
            </p>
          </div>
          <Link to={ctaTarget} className={lightBtnClass}>
            {ctaLabel}
          </Link>
        </div>
      </section>
    </div>
  )
}
