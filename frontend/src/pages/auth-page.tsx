import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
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

export function AuthPage({ initialMode }: AuthPageProps) {
  const { user, signIn, completeRegistration } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const locationState = location.state as AuthLocationState | null
  const from = locationState?.from ?? '/'

  const [mode, setMode] = useState<'login' | 'register'>(initialMode)

  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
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
    <div className="flex min-h-[calc(100vh-120px)] overflow-hidden bg-white">
      <div className="relative flex min-h-full w-full border-0 bg-white [@media(max-width:768px)]:flex-col">
        <div className={cn('absolute top-0 bottom-0 left-0 z-10 flex w-1/2 flex-col items-center justify-center bg-[#f4f8fc] px-12 py-[60px] transition-transform duration-[600ms] [transition-timing-function:cubic-bezier(0.65,0,0.35,1)] will-change-transform [@media(max-width:768px)]:static [@media(max-width:768px)]:order-1 [@media(max-width:768px)]:w-full [@media(max-width:768px)]:px-6 [@media(max-width:768px)]:pt-9 [@media(max-width:768px)]:pb-6', isRegister && 'translate-x-full [@media(max-width:768px)]:translate-x-0')}>
          <div className="flex h-[280px] w-[280px] items-center justify-center [@media(max-width:768px)]:h-[170px] [@media(max-width:768px)]:w-[170px]">
            <img
              src="/kucing-laptop.webp"
              alt="Mascot EventTixx"
              className={cn('h-full w-full object-contain transition-transform duration-[600ms] [transition-timing-function:cubic-bezier(0.65,0,0.35,1)]', isRegister && 'scale-x-[-1]')}
            />
          </div>
          <div className="mt-5 text-center">
            <span className="inline-block rounded bg-[#e3effc] px-[10px] py-[3px] text-[11px] font-semibold tracking-[0.04em] text-brand-deep uppercase">EventTixx</span>
            <p className="mt-[6px] mb-0 text-[13px] leading-[1.5] text-muted">
              {isRegister
                ? isOrganizerRegistration
                  ? 'Akun organizer mandiri untuk mengelola organisasi dan event.'
                  : 'Daftar sekali, checkout event kapan saja'
                : 'Pesan tiket mudah & cepat'}
            </p>
          </div>
        </div>

        <div className={cn('absolute top-0 right-0 bottom-0 flex w-1/2 flex-col items-center justify-center overflow-y-auto bg-white px-12 py-[60px] transition-transform duration-[600ms] [transition-timing-function:cubic-bezier(0.65,0,0.35,1)] will-change-transform [@media(max-width:768px)]:static [@media(max-width:768px)]:order-2 [@media(max-width:768px)]:w-full [@media(max-width:768px)]:px-6 [@media(max-width:768px)]:pt-7 [@media(max-width:768px)]:pb-11', isRegister && '-translate-x-full [@media(max-width:768px)]:translate-x-0')}>
          {locationState?.message && (
            <div className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]" role="alert">
              {locationState.message}
            </div>
          )}
          {isRegister ? (
            <div className="w-full max-w-[400px] animate-[authFadeIn_.4s_ease-out]">
              <div className="mb-6">
                <h1 className="m-0 text-[28px] font-[650] tracking-[-0.02em] text-ink">
                  {isOrganizerRegistration ? 'Daftar Akun Event Organizer' : 'Daftar Akun Customer'}
                </h1>
                <p className="mt-[6px] mb-0 text-[13.5px] leading-[1.5] font-normal text-muted">{registerSubtitle}</p>
                <p className="mt-[10px] inline-flex rounded-[6px] bg-brand-light px-[9px] py-[3px] text-[11px] font-semibold text-brand-deep">
                  Langkah {registrationStepNumber} dari {registrationStepCount}
                </p>
              </div>

              {regError && <div className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]" role="alert">{regError}</div>}

              {regStep === 'details' && (
                <form className="flex flex-col gap-[15px]" onSubmit={handleRequestOtp}>
                  <div className="flex flex-col gap-[5px]">
                    <label className="text-xs font-medium text-primary" htmlFor="reg-email">Email</label>
                    <div className="relative flex items-center">
                      <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
                        id="reg-email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  {!isOrganizerRegistration && (
                    <>
                      <div className="flex flex-col gap-[5px]">
                        <label className="text-xs font-medium text-primary" htmlFor="reg-name">Username (nama tampilan)</label>
                        <div className="relative flex items-center">
                          <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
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
                      </div>
                      <div className="flex flex-col gap-[5px]">
                        <label className="text-xs font-medium text-primary" htmlFor="reg-phone">Nomor telepon</label>
                        <div className="relative flex items-center">
                          <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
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
                      </div>
                      <div className="flex flex-col gap-[5px]">
                        <label className="text-xs font-medium text-primary" htmlFor="reg-password">Password</label>
                        <div className="relative flex items-center">
                          <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)] pr-12"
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
                          <button
                            type="button"
                            className="absolute right-0 flex min-h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-subtle transition-colors duration-150 hover:text-ink"
                            onClick={() => setShowRegPassword((prev) => !prev)}
                            aria-label={showRegPassword ? 'Sembunyikan password' : 'Lihat password'}
                          >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              {showRegPassword ? (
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
                        </div>
                      </div>
                    </>
                  )}
                  <button className="mt-[6px] inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={otpSubmitting}>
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
                  {otpNotice && <div className="mb-4 rounded-[6px] border border-[#cce8d8] bg-[#effaf4] px-3 py-[10px] text-xs text-[#236942]" role="status">{otpNotice}</div>}
                  {otpError && <div className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]" role="alert">{otpError}</div>}
                  <form className="flex flex-col gap-[15px]" onSubmit={handleVerifyOtp}>
                    <div className="flex flex-col gap-[5px]">
                      <label className="text-xs font-medium text-primary" htmlFor="reg-otp">Kode OTP</label>
                      <div className="relative flex items-center">
                        <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
                          id="reg-otp"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          placeholder="6 digit kode"
                          title="Masukkan 6 angka kode OTP."
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          required
                        />
                      </div>
                    </div>
                    {registrationToken && !isOrganizerRegistration ? (
                      <button
                        className="mt-[6px] inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60"
                        type="button"
                        disabled={regSubmitting}
                        onClick={() => completeRegistrationWithToken(registrationToken)}
                      >
                        {regSubmitting ? 'Membuat akun...' : 'Coba buat akun lagi'}
                      </button>
                    ) : (
                      <button className="mt-[6px] inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={otpSubmitting}>
                        {otpSubmitting
                          ? 'Memeriksa kode...'
                          : isOrganizerRegistration
                            ? 'Verifikasi Kode'
                            : 'Verifikasi dan Buat Akun'}
                      </button>
                    )}
                    <div className="mt-[2px] flex flex-wrap items-center justify-between gap-x-[14px] gap-y-2">
                      {(!registrationToken || isOrganizerRegistration) && (
                        <button
                          type="button"
                          className="inline min-h-11 cursor-pointer border-0 bg-transparent px-[2px] py-0 text-xs font-[550] text-brand-deep hover:underline disabled:cursor-not-allowed disabled:text-subtle disabled:no-underline"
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
                        className="inline min-h-11 cursor-pointer border-0 bg-transparent px-[2px] py-0 text-xs font-[550] text-brand-deep hover:underline disabled:cursor-not-allowed disabled:text-subtle disabled:no-underline"
                        onClick={handleEditRegistrationDetails}
                      >
                        {isOrganizerRegistration ? 'Ganti email' : 'Ubah data akun'}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {regStep === 'profile' && (
                <form className="flex flex-col gap-[15px]" onSubmit={handleCompleteRegistration}>
                  <div className="flex flex-col gap-[5px]">
                    <label className="text-xs font-medium text-primary" htmlFor="reg-name">
                      {isOrganizerRegistration ? 'Nama perusahaan / organisasi' : 'Nama lengkap'}
                    </label>
                    <div className="relative flex items-center">
                      <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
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
                  </div>

                  <div className="flex flex-col gap-[5px]">
                    <label className="text-xs font-medium text-primary" htmlFor="reg-phone">
                      Nomor telepon <span className="font-normal text-subtle">(opsional)</span>
                    </label>
                    <div className="relative flex items-center">
                      <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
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
                  </div>

                  <div className="flex flex-col gap-[5px]">
                    <label className="text-xs font-medium text-primary" htmlFor="reg-password">Password</label>
                    <div className="relative flex items-center">
                      <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)] pr-12"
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
                      <button
                        type="button"
                        className="absolute right-0 flex min-h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-subtle transition-colors duration-150 hover:text-ink"
                        onClick={() => setShowRegPassword((prev) => !prev)}
                        aria-label={showRegPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          {showRegPassword ? (
                            <>
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </>
                          ) : (
                            <>
                              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                              <line x1="1" y1="1" x2="23" y2="23" />
                            </>
                          )}
                        </svg>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-[5px]">
                    <label className="text-xs font-medium text-primary" htmlFor="reg-password-confirmation">Konfirmasi password</label>
                    <div className="relative flex items-center">
                      <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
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
                  </div>

                  <button className="mt-[6px] inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60" type="submit" disabled={regSubmitting}>
                    {regSubmitting ? 'Membuat akun...' : 'Buat Akun'}
                  </button>
                </form>
              )}

              <div className="mt-[18px] flex flex-col gap-[6px] text-center">
                <p className="mt-1 mb-0 border-t border-line pt-2 text-xs text-secondary">
                  {isOrganizerRegistration ? 'Ingin membeli tiket?' : 'Mau menyelenggarakan event?'}{' '}
                  <Link
                    className="inline-flex min-h-11 items-center font-semibold text-brand-deep hover:underline"
                    to={isOrganizerRegistration ? '/register' : '/register/organizer'}
                    state={isOrganizerRegistration ? undefined : { from: '/daftar-organizer' }}
                  >
                    {isOrganizerRegistration ? 'Daftar sebagai Customer' : 'Daftar sebagai Event Organizer'}
                  </Link>
                </p>
                <p className="m-0 text-xs text-secondary">
                  Sudah punya akun?{' '}
                  <button type="button" className="inline cursor-pointer border-0 bg-transparent p-0 text-xs font-[550] text-brand-deep hover:underline disabled:cursor-not-allowed disabled:text-subtle disabled:no-underline" onClick={switchToLogin}>
                    Masuk di sini
                  </button>
                </p>
                <p className="m-0 text-xs">
                  <Link className="text-subtle hover:text-ink hover:underline" to={from}>Kembali dan lanjut sebagai tamu</Link>
                </p>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[400px] animate-[authFadeIn_.4s_ease-out]">
              <div className="mb-6">
                <h1 className="m-0 text-[28px] font-[650] tracking-[-0.02em] text-ink">Login</h1>
                <p className="mt-[6px] mb-0 text-[13.5px] leading-[1.5] font-normal text-muted">Masuk untuk mengelola tiket dan transaksi Anda</p>
              </div>

              {locationState?.message && (
                <div className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]" role="status">
                  {locationState.message}
                </div>
              )}
              {loginError && (
                <div className="mb-4 rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-3 py-[10px] text-xs text-[#9c3438]" role="alert">
                  {loginError}
                </div>
              )}

              <form className="flex flex-col gap-[15px]" onSubmit={handleLoginSubmit}>
                <div className="flex flex-col gap-[5px]">
                  <label className="text-xs font-medium text-primary" htmlFor="login-email">Email</label>
                  <div className="relative flex items-center">
                    <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)]"
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-[5px]">
                  <label className="text-xs font-medium text-primary" htmlFor="login-password">Password</label>
                  <div className="relative flex items-center">
                    <input className="min-h-[42px] w-full rounded-[6px] border border-line-strong bg-white px-3 py-[9px] text-[13px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-[#8c939c] focus:border-brand-deep focus:shadow-[0_0_0_3px_rgba(11,98,168,0.12)] pr-12"
                      id="login-password"
                      type={showLoginPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-0 flex min-h-11 w-11 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-subtle transition-colors duration-150 hover:text-ink"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      aria-label={showLoginPassword ? 'Sembunyikan password' : 'Lihat password'}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {showLoginPassword ? (
                          <>
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </>
                        ) : (
                          <>
                            <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                            <line x1="1" y1="1" x2="23" y2="23" />
                          </>
                        )}
                      </svg>
                    </button>
                  </div>
                </div>

                <button
                  className="mt-[6px] inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-[6px] border border-transparent bg-brand-deep px-[18px] text-[13px] font-semibold text-white transition-colors duration-150 hover:enabled:bg-brand-deep-hover disabled:cursor-not-allowed disabled:opacity-60"
                  type="submit"
                  disabled={loginSubmitting}
                >
                  {loginSubmitting ? 'Memeriksa...' : 'Login'}
                </button>
              </form>

              <div className="mt-[18px] flex flex-col gap-[6px] text-center">
                <p className="m-0 text-xs text-secondary">
                  Belum punya akun?{' '}
                  <button type="button" className="inline cursor-pointer border-0 bg-transparent p-0 text-xs font-[550] text-brand-deep hover:underline disabled:cursor-not-allowed disabled:text-subtle disabled:no-underline" onClick={switchToRegister}>
                    Daftar sekarang
                  </button>
                </p>
                <p className="m-0 text-xs">
                  <Link className="text-subtle hover:text-ink hover:underline" to={from}>Kembali dan lanjut sebagai tamu</Link>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
