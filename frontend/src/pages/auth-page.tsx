import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { AuthArtwork } from '../components/auth-artwork'
import {
  requestRegistrationOtp,
  verifyRegistrationOtp,
} from '../features/auth/auth-api'
import { useAuth } from '../features/auth/auth-hook'
import {
  getStoredUser,
  isOrganizerActive,
  type AuthUser,
} from '../features/auth/auth-session'
import { cn } from '../lib/cn'

type AuthLocationState = {
  from?: string
  message?: string
}

type RegisterStep = 'details' | 'otp' | 'profile'

type AuthPageProps = {
  initialMode: 'login' | 'register'
}

const REMEMBERED_EMAIL_KEY = 'eventtixx:remembered-email'

const readRememberedEmail = () => {
  try {
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) ?? ''
  } catch {
    return ''
  }
}

const storeRememberedEmail = (email: string, remember: boolean) => {
  try {
    if (remember && email) {
      window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email)
    } else {
      window.localStorage.removeItem(REMEMBERED_EMAIL_KEY)
    }
  } catch {
    // Storage can be blocked in private browsing; the toggle still works for this tab.
  }
}

const resolveAfterLogin = (nextUser: AuthUser | null, from: string) => {
  if (nextUser?.role === 'EVENT_ORGANIZER' && !isOrganizerActive(nextUser)) {
    return '/daftar-organizer'
  }
  if (nextUser && (nextUser.role !== 'CUSTOMER' || isOrganizerActive(nextUser))) {
    return '/workspace'
  }
  return from
}

const resolveAfterRegister = (isOrganizerRegistration: boolean) =>
  isOrganizerRegistration ? '/daftar-organizer' : '/'

const fieldGroupClass = 'group flex flex-col gap-1.5'
const labelClass =
  'text-[13px] font-bold text-[#1d2025] transition-colors duration-150 group-focus-within:text-[#0b62a8]'
const inputClass =
  'min-h-11 w-full rounded-none border-0 border-b border-[#858b93] bg-transparent px-0 py-2 text-[15px] text-[#111214] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#6b7077] focus:border-[#0b62a8] focus:shadow-[0_2px_0_0_#0b62a8] focus-visible:outline-none'
const passwordInputClass = cn(inputClass, 'pr-11')
const alertClass =
  'rounded-[12px] border border-[#f2c9c2] bg-[#fff4f1] px-3.5 py-3 text-[12.5px] leading-[1.5] font-semibold text-[#9c342c]'
const noticeClass =
  'rounded-[12px] border border-[#c8e4d5] bg-[#f2fbf6] px-3.5 py-3 text-[12.5px] leading-[1.5] font-semibold text-[#226140]'
const primaryButtonClass =
  'inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-[14px] border-0 bg-[#111214] px-5 text-[15px] font-bold text-white transition-[background-color,transform,opacity] duration-150 hover:enabled:bg-[#26292e] active:enabled:translate-y-px disabled:cursor-not-allowed disabled:opacity-60'
const textButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center rounded-sm border-0 bg-transparent px-1 text-[13px] font-bold text-[#0b62a8] hover:underline disabled:cursor-not-allowed disabled:text-[#8b8e94] disabled:no-underline'
const footerTextClass = 'text-[13px] leading-[1.5] text-[#646970]'

function PasswordToggle({
  visible,
  onToggle,
}: {
  visible: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      className="absolute right-0 bottom-0 flex h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[#6c7077] transition-colors duration-150 hover:text-[#111214]"
      onClick={onToggle}
      aria-label={visible ? 'Sembunyikan password' : 'Lihat password'}
      aria-pressed={visible}
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {visible ? (
          <>
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </>
        ) : (
          <>
            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8s-4 8-11 8-11-8-11-8a18.5 18.5 0 0 1 2.16-3.19m-6.72 1.07a3 3 0 1 1 4.24 4.24" />
            <line x1="1" y1="1" x2="23" y2="23" />
          </>
        )}
      </svg>
    </button>
  )
}

function GoogleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A8.65 8.65 0 0 0 9 0 9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z"
      />
    </svg>
  )
}

export function AuthPage({ initialMode }: AuthPageProps) {
  const { user, signIn, completeRegistration } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const locationState = location.state as AuthLocationState | null
  const from = locationState?.from ?? '/'

  const [mode, setMode] = useState<'login' | 'register'>(initialMode)

  const [loginEmail, setLoginEmail] = useState(readRememberedEmail)
  const [loginPassword, setLoginPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(() => readRememberedEmail() !== '')
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [loginSubmitting, setLoginSubmitting] = useState(false)
  const [loginError, setLoginError] = useState('')

  const [regStep, setRegStep] = useState<RegisterStep>('details')
  const [regEmail, setRegEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpNotice, setOtpNotice] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpSubmitting, setOtpSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [registrationToken, setRegistrationToken] = useState('')
  const [regName, setRegName] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regPasswordConfirmation, setRegPasswordConfirmation] = useState('')
  const [showRegPassword, setShowRegPassword] = useState(false)
  const [regSubmitting, setRegSubmitting] = useState(false)
  const [regError, setRegError] = useState('')

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [resendCooldown])

  const afterLoginDestination = resolveAfterLogin(user, from)
  const isOrganizerRegistration =
    location.pathname === '/register/organizer' || from === '/daftar-organizer'
  const afterRegisterDestination = resolveAfterRegister(isOrganizerRegistration)
  const afterRegisterState = isOrganizerRegistration
    ? { organizationName: regName.trim() }
    : undefined
  const registrationStepNumber = isOrganizerRegistration
    ? regStep === 'details'
      ? 1
      : regStep === 'otp'
        ? 2
        : 3
    : regStep === 'otp'
      ? 2
      : 1
  const registrationStepCount = isOrganizerRegistration ? 3 : 2
  if (user) {
    const destination = mode === 'register' ? afterRegisterDestination : afterLoginDestination
    return (
      <Navigate
        to={destination}
        state={mode === 'register' ? afterRegisterState : undefined}
        replace
      />
    )
  }

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginSubmitting(true)
    setLoginError('')
    try {
      await signIn(loginEmail, loginPassword)
      storeRememberedEmail(loginEmail.trim(), rememberMe)
      const signedInUser = getStoredUser()
      navigate(resolveAfterLogin(signedInUser, from), { replace: true })
    } catch (cause) {
      setLoginError(getErrorMessage(cause))
    } finally {
      setLoginSubmitting(false)
    }
  }

  const handleRequestOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setOtpError('')
    setRegError('')
    setOtpNotice('')
    setOtpSubmitting(true)
    const email = regEmail.trim()
    try {
      const result = await requestRegistrationOtp(email)
      setRegEmail(email)
      setResendCooldown(result.resendCooldownSeconds)
      setOtpCode('')
      setRegStep('otp')
      setOtpNotice(
        result.sent
          ? `Kode 6 digit sudah dikirim ke ${email}. Berlaku ${Math.round(result.expiresInSeconds / 60)} menit.`
          : `Kode OTP belum berhasil dikirim ke ${email}. Tunggu hitung mundur selesai lalu kirim ulang.`,
      )
    } catch (cause) {
      setRegError(getErrorMessage(cause))
    } finally {
      setOtpSubmitting(false)
    }
  }

  const completeRegistrationWithToken = async (token: string) => {
    setRegSubmitting(true)
    setRegError('')
    try {
      await completeRegistration({
        registrationToken: token,
        accountType: isOrganizerRegistration ? 'EVENT_ORGANIZER' : 'CUSTOMER',
        name: regName.trim(),
        ...(regPhone.trim() ? { phone: regPhone.trim() } : {}),
        password: regPassword,
      })
      navigate(afterRegisterDestination, { replace: true, state: afterRegisterState })
    } catch (cause) {
      setRegError(getErrorMessage(cause))
    } finally {
      setRegSubmitting(false)
    }
  }

  const handleVerifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setOtpError('')
    setOtpSubmitting(true)
    try {
      const result = await verifyRegistrationOtp(regEmail, otpCode.trim())
      setRegistrationToken(result.registrationToken)
      if (isOrganizerRegistration) {
        setRegStep('profile')
      } else {
        await completeRegistrationWithToken(result.registrationToken)
      }
    } catch (cause) {
      setOtpError(getErrorMessage(cause))
    } finally {
      setOtpSubmitting(false)
    }
  }

  const handleResendOtp = async () => {
    setOtpError('')
    setOtpNotice('')
    setResending(true)
    try {
      const result = await requestRegistrationOtp(regEmail)
      setResendCooldown(result.resendCooldownSeconds)
      setOtpNotice(
        result.sent
          ? `Kode baru sudah dikirim ke ${regEmail}.`
          : 'Kode belum berhasil dikirim. Coba kirim ulang lagi nanti.',
      )
    } catch (cause) {
      setOtpError(getErrorMessage(cause))
    } finally {
      setResending(false)
    }
  }

  const handleEditRegistrationDetails = () => {
    setRegStep('details')
    setOtpCode('')
    setOtpError('')
    setOtpNotice('')
    setResendCooldown(0)
    setRegistrationToken('')
    setRegError('')
  }

  const handleCompleteRegistration = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (regPassword !== regPasswordConfirmation) {
      setRegError('Konfirmasi password belum sama.')
      return
    }
    await completeRegistrationWithToken(registrationToken)
  }

  const switchToRegister = (e: React.MouseEvent) => {
    e.preventDefault()
    setLoginError('')
    setRegError('')
    setMode('register')
    navigate(isOrganizerRegistration ? '/register/organizer' : '/register', {
      state: { from },
      replace: true,
    })
  }

  const switchToLogin = (e: React.MouseEvent) => {
    e.preventDefault()
    setRegError('')
    setOtpError('')
    setMode('login')
    navigate('/login', { state: { from }, replace: true })
  }

  const isRegister = mode === 'register'

  const registerSubtitle =
    regStep === 'details'
      ? isOrganizerRegistration
        ? 'Gunakan email berbeda dari akun Customer. Akun Event Organizer berdiri sendiri.'
        : 'Isi data akun Customer sekaligus. Email akan diverifikasi dengan kode OTP.'
      : regStep === 'otp'
        ? 'Masukkan kode OTP yang dikirim ke email'
        : isOrganizerRegistration
          ? 'Masukkan nama perusahaan atau organisasi yang akan didaftarkan sebagai Event Organizer'
          : 'Lengkapi data diri untuk menyelesaikan pendaftaran'

  return (
    <main className="auth-page font-auth min-h-[100dvh] bg-[#ececea] text-[#111214] lg:grid lg:grid-cols-[minmax(0,1.08fr)_minmax(440px,0.92fr)]">
      <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden px-5 py-6 sm:min-h-[320px] sm:py-8 lg:min-h-[100dvh] lg:px-10 lg:py-12">
        <AuthArtwork />
      </div>

      <div className="flex items-center justify-center p-3 sm:p-5 lg:min-h-[100dvh] lg:p-6">
        <section
          className="relative flex min-h-0 w-full max-w-[620px] flex-col rounded-[26px] border border-[#e2e3e5] bg-white px-5 py-8 shadow-[0_18px_50px_rgba(21,41,85,0.08)] sm:rounded-[30px] sm:px-9 sm:py-10 lg:px-12 lg:py-10"
          aria-label={isRegister ? 'Formulir pendaftaran EventTixx' : 'Formulir masuk EventTixx'}
        >
          <Link
            to="/"
            aria-label="Tutup dan kembali ke beranda"
            className="absolute top-4 right-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#d9dce1] bg-white text-[#1d2025] transition-colors duration-150 hover:bg-[#f2f3f4] hover:text-[#111214] active:bg-[#e7e9eb] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b62a8] sm:top-6 sm:right-6 lg:top-8 lg:right-8"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 4l10 10M14 4L4 14" />
            </svg>
          </Link>

          <div className="mx-auto flex w-full max-w-[372px] flex-1 flex-col justify-center animate-[authFadeIn_.35s_ease-out]">
            <Link
              to="/"
              className="inline-flex items-center justify-center self-center rounded-sm"
              aria-label="Kembali ke beranda EventTixx"
            >
              <img
                src="/Logo.webp"
                alt="EventTixx"
                width={835}
                height={299}
                className="h-8 w-auto sm:h-9"
              />
            </Link>

            {isRegister ? (
              <>
                <div
                  className="mt-6 flex items-center justify-center gap-1.5"
                  role="progressbar"
                  aria-label="Langkah pendaftaran"
                  aria-valuemin={1}
                  aria-valuemax={registrationStepCount}
                  aria-valuenow={registrationStepNumber}
                  aria-valuetext={`Langkah ${registrationStepNumber} dari ${registrationStepCount}`}
                >
                  {Array.from({ length: registrationStepCount }, (_, index) => (
                    <span
                      key={index}
                      aria-hidden="true"
                      className={cn(
                        'h-1.5 rounded-full transition-[width,background-color] duration-200',
                        index < registrationStepNumber ? 'w-7 bg-[#0b62a8]' : 'w-3 bg-[#d9dce1]',
                      )}
                    />
                  ))}
                </div>

                <div className="mt-4 text-center">
                  <h1 className="m-0 text-balance font-display text-[clamp(28px,3.4vw,36px)] leading-[1.08] font-semibold tracking-[-0.015em] text-[#111214]">
                    {isOrganizerRegistration
                      ? 'Daftar Akun Event Organizer'
                      : 'Daftar Akun Customer'}
                  </h1>
                  <p className="mx-auto mt-2.5 mb-0 max-w-[320px] text-[13.5px] leading-[1.55] text-[#646970]">
                    {registerSubtitle}
                  </p>
                </div>

                {locationState?.message && (
                  <div className={cn(alertClass, 'mt-5')} role="status">
                    {locationState.message}
                  </div>
                )}
                {regError && (
                  <div className={cn(alertClass, 'mt-5')} role="alert">
                    {regError}
                  </div>
                )}

                {regStep === 'details' && (
                  <form className="mt-7 flex flex-col gap-[18px]" onSubmit={handleRequestOtp}>
                    <div className={fieldGroupClass}>
                      <label className={labelClass} htmlFor="reg-email">
                        Email
                      </label>
                      <input
                        className={inputClass}
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                      />
                    </div>

                    {!isOrganizerRegistration && (
                      <>
                        <div className={fieldGroupClass}>
                          <label className={labelClass} htmlFor="reg-name">
                            Username (nama tampilan)
                          </label>
                          <input
                            className={inputClass}
                            id="reg-name"
                            type="text"
                            autoComplete="name"
                            minLength={2}
                            maxLength={100}
                            placeholder="Nama yang ditampilkan"
                            value={regName}
                            onChange={(e) => setRegName(e.target.value)}
                            required
                          />
                        </div>

                        <div className={fieldGroupClass}>
                          <label className={labelClass} htmlFor="reg-phone">
                            Nomor telepon
                          </label>
                          <input
                            className={inputClass}
                            id="reg-phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            placeholder="08xxxxxxxxxx"
                            pattern="[0-9+]{8,20}"
                            title="Masukkan 8 sampai 20 angka atau tanda +."
                            value={regPhone}
                            onChange={(e) => setRegPhone(e.target.value)}
                            required
                          />
                        </div>

                        <div className={fieldGroupClass}>
                          <label className={labelClass} htmlFor="reg-password">
                            Password
                          </label>
                          <div className="relative">
                            <input
                              className={passwordInputClass}
                              id="reg-password"
                              type={showRegPassword ? 'text' : 'password'}
                              autoComplete="new-password"
                              minLength={8}
                              maxLength={100}
                              placeholder="Minimal 8 karakter"
                              value={regPassword}
                              onChange={(e) => setRegPassword(e.target.value)}
                              required
                            />
                            <PasswordToggle
                              visible={showRegPassword}
                              onToggle={() => setShowRegPassword((prev) => !prev)}
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <button
                      className={cn(primaryButtonClass, 'mt-1')}
                      type="submit"
                      disabled={otpSubmitting}
                    >
                      {otpSubmitting
                        ? 'Mengirim kode...'
                        : isOrganizerRegistration
                          ? 'Kirim Kode OTP'
                          : 'Daftar dan Kirim Kode OTP'}
                    </button>
                  </form>
                )}

                {regStep === 'otp' && (
                  <>
                    {otpNotice && (
                      <div className={cn(noticeClass, 'mt-5')} role="status">
                        {otpNotice}
                      </div>
                    )}
                    {otpError && (
                      <div className={cn(alertClass, 'mt-5')} role="alert">
                        {otpError}
                      </div>
                    )}
                    <form className="mt-7 flex flex-col gap-[18px]" onSubmit={handleVerifyOtp}>
                      <div className={fieldGroupClass}>
                        <label className={labelClass} htmlFor="reg-otp">
                          Kode OTP
                        </label>
                        <input
                          className={inputClass}
                          id="reg-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          placeholder="6 digit kode"
                          title="Masukkan 6 angka kode OTP."
                          value={otpCode}
                          onChange={(e) =>
                            setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          required
                        />
                      </div>

                      {registrationToken && !isOrganizerRegistration ? (
                        <button
                          className={cn(primaryButtonClass, 'mt-1')}
                          type="button"
                          disabled={regSubmitting}
                          onClick={() => completeRegistrationWithToken(registrationToken)}
                        >
                          {regSubmitting ? 'Membuat akun...' : 'Coba buat akun lagi'}
                        </button>
                      ) : (
                        <button
                          className={cn(primaryButtonClass, 'mt-1')}
                          type="submit"
                          disabled={otpSubmitting}
                        >
                          {otpSubmitting
                            ? 'Memeriksa kode...'
                            : isOrganizerRegistration
                              ? 'Verifikasi Kode'
                              : 'Verifikasi dan Buat Akun'}
                        </button>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-x-4">
                        {(!registrationToken || isOrganizerRegistration) && (
                          <button
                            type="button"
                            className={textButtonClass}
                            onClick={handleResendOtp}
                            disabled={resending || resendCooldown > 0}
                          >
                            {resendCooldown > 0
                              ? `Kirim ulang dalam ${resendCooldown} detik`
                              : resending
                                ? 'Mengirim ulang...'
                                : 'Kirim ulang kode'}
                          </button>
                        )}
                        <button
                          type="button"
                          className={cn(textButtonClass, 'ml-auto')}
                          onClick={handleEditRegistrationDetails}
                        >
                          {isOrganizerRegistration ? 'Ganti email' : 'Ubah data akun'}
                        </button>
                      </div>
                    </form>
                  </>
                )}

                {regStep === 'profile' && (
                  <form className="mt-7 flex flex-col gap-[18px]" onSubmit={handleCompleteRegistration}>
                    <div className={fieldGroupClass}>
                      <label className={labelClass} htmlFor="reg-name">
                        {isOrganizerRegistration ? 'Nama perusahaan / organisasi' : 'Nama lengkap'}
                      </label>
                      <input
                        className={inputClass}
                        id="reg-name"
                        type="text"
                        autoComplete={isOrganizerRegistration ? 'organization' : 'name'}
                        minLength={2}
                        maxLength={100}
                        placeholder={
                          isOrganizerRegistration ? 'Contoh: Pestapora' : 'Nama Lengkap'
                        }
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                      />
                    </div>

                    <div className={fieldGroupClass}>
                      <label className={labelClass} htmlFor="reg-phone">
                        Nomor telepon{' '}
                        <span className="font-semibold text-[#7a7f86]">(opsional)</span>
                      </label>
                      <input
                        className={inputClass}
                        id="reg-phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="08xxxxxxxxxx"
                        pattern="[0-9+]{8,20}"
                        title="Masukkan 8 sampai 20 angka atau tanda +."
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                      />
                    </div>

                    <div className={fieldGroupClass}>
                      <label className={labelClass} htmlFor="reg-password">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          className={passwordInputClass}
                          id="reg-password"
                          type={showRegPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={100}
                          placeholder="Minimal 8 karakter"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                        />
                        <PasswordToggle
                          visible={showRegPassword}
                          onToggle={() => setShowRegPassword((prev) => !prev)}
                        />
                      </div>
                    </div>

                    <div className={fieldGroupClass}>
                      <label className={labelClass} htmlFor="reg-password-confirmation">
                        Konfirmasi password
                      </label>
                      <input
                        className={inputClass}
                        id="reg-password-confirmation"
                        type={showRegPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={8}
                        maxLength={100}
                        placeholder="Ulangi password"
                        value={regPasswordConfirmation}
                        onChange={(e) => setRegPasswordConfirmation(e.target.value)}
                        required
                      />
                    </div>

                    <button
                      className={cn(primaryButtonClass, 'mt-1')}
                      type="submit"
                      disabled={regSubmitting}
                    >
                      {regSubmitting ? 'Membuat akun...' : 'Buat Akun'}
                    </button>
                  </form>
                )}

                <div className="mt-7 flex flex-col items-center gap-1 border-t border-[#ececea] pt-4 text-center">
                  <p className={cn(footerTextClass, 'm-0')}>
                    {isOrganizerRegistration ? 'Ingin membeli tiket?' : 'Mau menyelenggarakan event?'}{' '}
                    <Link
                      className="inline-flex min-h-11 items-center rounded-sm text-[13px] font-bold text-[#0b62a8] hover:underline"
                      to={isOrganizerRegistration ? '/register' : '/register/organizer'}
                      state={isOrganizerRegistration ? undefined : { from: '/daftar-organizer' }}
                    >
                      {isOrganizerRegistration
                        ? 'Daftar sebagai Customer'
                        : 'Daftar sebagai Event Organizer'}
                    </Link>
                  </p>
                  <p className={cn(footerTextClass, 'm-0')}>
                    Sudah punya akun?{' '}
                    <button type="button" className={textButtonClass} onClick={switchToLogin}>
                      Masuk di sini
                    </button>
                  </p>
                  <p className={cn(footerTextClass, 'm-0')}>
                    <Link
                      className="inline-flex min-h-11 items-center rounded-sm text-[#5a6068] hover:text-[#111214] hover:underline"
                      to={from}
                    >
                      Kembali dan lanjut sebagai tamu
                    </Link>
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="mt-7 text-center">
                  <h1 className="m-0 text-balance font-display text-[clamp(32px,3.6vw,40px)] leading-[1.06] font-semibold tracking-[-0.015em] text-[#111214]">
                    Halo lagi!
                  </h1>
                  <p className="mx-auto mt-2.5 mb-0 max-w-[290px] text-[14px] leading-[1.55] text-[#646970]">
                    Masuk dulu, tiket event favoritmu sudah menunggu di dalam.
                  </p>
                </div>

                {locationState?.message && (
                  <div className={cn(alertClass, 'mt-5')} role="status">
                    {locationState.message}
                  </div>
                )}
                {loginError && (
                  <div className={cn(alertClass, 'mt-5')} role="alert">
                    {loginError}
                  </div>
                )}

                <form className="mt-7 flex flex-col gap-[18px]" onSubmit={handleLoginSubmit}>
                  <div className={fieldGroupClass}>
                    <label className={labelClass} htmlFor="login-email">
                      Email
                    </label>
                    <input
                      className={inputClass}
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@email.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className={fieldGroupClass}>
                    <label className={labelClass} htmlFor="login-password">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        className={passwordInputClass}
                        id="login-password"
                        type={showLoginPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Masukkan password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                      />
                      <PasswordToggle
                        visible={showLoginPassword}
                        onToggle={() => setShowLoginPassword((prev) => !prev)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-4">
                    <label
                      className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[13px] font-bold text-[#2a2d33]"
                      htmlFor="login-remember"
                    >
                      <input
                        id="login-remember"
                        type="checkbox"
                        className="peer sr-only"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                      />
                      <span
                        aria-hidden="true"
                        className="flex h-[19px] w-[19px] items-center justify-center rounded-[5px] border-[1.5px] border-[#858b93] bg-white text-white transition-colors duration-150 peer-checked:border-[#111214] peer-checked:bg-[#111214] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#0b62a8]"
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                          <path
                            d="M2.2 6.3 4.8 8.8 9.8 3.4"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>
                      Ingat saya
                    </label>
                    <Link
                      to={from}
                      className="inline-flex min-h-11 items-center rounded-sm text-[13px] font-bold text-[#5a6068] transition-colors duration-150 hover:text-[#111214] hover:underline"
                    >
                      Lanjut sebagai tamu
                    </Link>
                  </div>

                  <button
                    className={cn(primaryButtonClass, 'mt-0.5')}
                    type="submit"
                    disabled={loginSubmitting}
                  >
                    {loginSubmitting ? 'Memeriksa...' : 'Masuk'}
                  </button>
                </form>

                {/* TODO: aktifkan setelah backend menyediakan OAuth Google. */}
                <button
                  type="button"
                  disabled
                  className="mt-3 inline-flex min-h-[52px] w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-[14px] border-0 bg-[#f0f0ee] px-3 py-2 text-[13.5px] font-bold text-[#555b63]"
                >
                  <GoogleIcon />
                  <span>Masuk dengan Google</span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold tracking-[0.03em] text-[#5f666f] uppercase">
                    Segera hadir
                  </span>
                </button>

                <p className={cn(footerTextClass, 'mt-9 text-center')}>
                  Belum punya akun?{' '}
                  <button type="button" className={textButtonClass} onClick={switchToRegister}>
                    Daftar sekarang
                  </button>
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}
