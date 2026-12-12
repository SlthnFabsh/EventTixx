import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { resendVerificationEmail } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/auth-hook'
import { getStoredUser } from '../features/auth/auth-session'

type AuthLocationState = {
  from?: string
  message?: string
}

type RegistrationNotice = {
  email: string
  emailVerificationSent: boolean
}

type AuthPageProps = {
  initialMode: 'login' | 'register'
}

export function AuthPage({ initialMode }: AuthPageProps) {
  const { user, signIn, signUp } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const locationState = location.state as AuthLocationState | null
  const from = locationState?.from ?? '/'
  const destination = user?.role === 'CUSTOMER' ? from : '/workspace'

  // Derive mode from prop, or allow internal switch with smooth transition
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)

  // Login form state
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [showLoginPassword, setShowLoginPassword] = useState(false)
  const [loginSubmitting, setLoginSubmitting] = useState(false)
  const [loginError, setLoginError] = useState('')

  // Register form state
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPhone, setRegPhone] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regPasswordConfirmation, setRegPasswordConfirmation] = useState('')
  const [showRegPassword, setShowRegPassword] = useState(false)
  const [regSubmitting, setRegSubmitting] = useState(false)
  const [regError, setRegError] = useState('')
  const [registration, setRegistration] = useState<RegistrationNotice | null>(null)
  const [resending, setResending] = useState(false)
  const [resendMessage, setResendMessage] = useState('')

  if (user && !registration) {
    return <Navigate to={destination} replace />
  }

  const handleLoginSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginSubmitting(true)
    setLoginError('')
    try {
      await signIn(loginEmail, loginPassword)
      const signedInUser = getStoredUser()
      navigate(signedInUser?.role === 'CUSTOMER' ? from : '/workspace', { replace: true })
    } catch (cause) {
      setLoginError(getErrorMessage(cause))
    } finally {
      setLoginSubmitting(false)
    }
  }

  const handleRegisterSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (regPassword !== regPasswordConfirmation) {
      setRegError('Konfirmasi password belum sama.')
      return
    }

    setRegSubmitting(true)
    setRegError('')
    try {
      const result = await signUp({
        name: regName.trim(),
        email: regEmail.trim(),
        ...(regPhone.trim() ? { phone: regPhone.trim() } : {}),
        password: regPassword,
      })
      setRegistration({
        email: result.user.email,
        emailVerificationSent: result.emailVerificationSent,
      })
    } catch (cause) {
      setRegError(getErrorMessage(cause))
    } finally {
      setRegSubmitting(false)
    }
  }

  const handleResendVerification = async () => {
    setResending(true)
    setRegError('')
    setResendMessage('')
    try {
      const result = await resendVerificationEmail()
      setResendMessage(
        result.sent
          ? `Tautan verifikasi dikirim ulang ke ${registration?.email}.`
          : 'Email verifikasi belum berhasil dikirim. Coba lagi nanti.',
      )
    } catch (cause) {
      setRegError(getErrorMessage(cause))
    } finally {
      setResending(false)
    }
  }

  const switchToRegister = (e: React.MouseEvent) => {
    e.preventDefault()
    setLoginError('')
    setMode('register')
    window.history.replaceState({ from }, '', '/register')
  }

  const switchToLogin = (e: React.MouseEvent) => {
    e.preventDefault()
    setRegError('')
    setMode('login')
    window.history.replaceState({ from }, '', '/login')
  }

  // Post-registration success view
  if (registration) {
    return (
      <div className="auth-stage">
        <div className="auth-card-frame is-register">
          <div className="auth-panel-form">
            <div className="auth-form-header">
              <h1 className="auth-title">Akun Berhasil Dibuat</h1>
              <p className="auth-subtitle">
                {registration.emailVerificationSent
                  ? `Tautan verifikasi telah dikirim ke ${registration.email}.`
                  : `Akun untuk ${registration.email} sudah dibuat, tetapi email verifikasi belum terkirim.`}
              </p>
            </div>

            {regError && <div className="auth-notice notice-error" role="alert">{regError}</div>}
            {resendMessage && <div className="auth-notice status-success" role="status">{resendMessage}</div>}

            <div className="auth-form-body">
              {registration.emailVerificationSent && (
                <button
                  className="auth-submit-btn auth-btn-secondary"
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                >
                  {resending ? 'Mengirim ulang...' : 'Kirim ulang email verifikasi'}
                </button>
              )}

              <Link className="auth-submit-btn" to={from}>
                {from === '/' ? 'Lanjut ke daftar event' : 'Lanjutkan'}
              </Link>
            </div>
          </div>

          <div className="auth-panel-visual">
            <div className="auth-mascot-wrap">
              <img
                src="/kucing-laptop.webp"
                alt="Mascot EventTixx"
                className="auth-mascot-img"
              />
            </div>
            <div className="auth-visual-caption">
              <span className="auth-visual-tag">EventTixx</span>
              <p>Satu langkah lagi menuju event favoritmu</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const isRegister = mode === 'register'

  return (
    <div className="auth-stage">
      <div className={`auth-card-frame ${isRegister ? 'is-register' : 'is-login'}`}>
        {/* Visual / Mascot Sliding Panel */}
        <div className="auth-panel-visual">
          <div className="auth-mascot-wrap">
            <img
              src="/kucing-laptop.webp"
              alt="Mascot EventTixx"
              className="auth-mascot-img"
            />
          </div>
          <div className="auth-visual-caption">
            <span className="auth-visual-tag">EventTixx</span>
            <p>
              {isRegister
                ? 'Daftar sekali, checkout event kapan saja'
                : 'Pesan tiket mudah & cepat'}
            </p>
          </div>
        </div>

        {/* Form Container (Login on left side of frame during register, or right side during login) */}
        <div className="auth-panel-form">
          {isRegister ? (
            /* Register Form */
            <div className="auth-form-content">
              <div className="auth-form-header">
                <h1 className="auth-title">Daftar Akun</h1>
                <p className="auth-subtitle">Buat akun untuk simpan tiket dan riwayat transaksi</p>
              </div>

              {regError && <div className="auth-notice notice-error" role="alert">{regError}</div>}

              <form className="auth-form-body" onSubmit={handleRegisterSubmit}>
                <div className="auth-input-group">
                  <label htmlFor="reg-name">Nama lengkap</label>
                  <div className="auth-input-wrapper">
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      minLength={2}
                      maxLength={100}
                      placeholder="Nama Lengkap"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="auth-input-group">
                  <label htmlFor="reg-email">Email</label>
                  <div className="auth-input-wrapper">
                    <input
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

                <div className="auth-input-group">
                  <label htmlFor="reg-phone">
                    Nomor telepon <span className="auth-label-opt">(opsional)</span>
                  </label>
                  <div className="auth-input-wrapper">
                    <input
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

                <div className="auth-input-group">
                  <label htmlFor="reg-password">Password</label>
                  <div className="auth-input-wrapper">
                    <input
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
                      className="auth-pw-toggle"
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

                <div className="auth-input-group">
                  <label htmlFor="reg-password-confirmation">Konfirmasi password</label>
                  <div className="auth-input-wrapper">
                    <input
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

                <button className="auth-submit-btn" type="submit" disabled={regSubmitting}>
                  {regSubmitting ? 'Membuat akun...' : 'Daftar Sekarang'}
                </button>
              </form>

              <div className="auth-footer-links">
                <p className="auth-switch-link">
                  Sudah punya akun?{' '}
                  <button type="button" className="auth-inline-link" onClick={switchToLogin}>
                    Masuk di sini
                  </button>
                </p>
                <p className="auth-guest-link">
                  Menyelenggarakan event? <Link to="/register/organizer">Daftar sebagai organizer</Link>
                </p>
                <p className="auth-guest-link">
                  <Link to={from}>Kembali dan lanjut sebagai tamu</Link>
                </p>
              </div>
            </div>
          ) : (
            /* Login Form */
            <div className="auth-form-content">
              <div className="auth-form-header">
                <h1 className="auth-title">Login</h1>
                <p className="auth-subtitle">Masuk untuk mengelola tiket dan transaksi Anda</p>
              </div>

              {locationState?.message && (
                <div className="auth-notice notice-error" role="status">
                  {locationState.message}
                </div>
              )}
              {loginError && (
                <div className="auth-notice notice-error" role="alert">
                  {loginError}
                </div>
              )}

              <form className="auth-form-body" onSubmit={handleLoginSubmit}>
                <div className="auth-input-group">
                  <label htmlFor="login-email">Email</label>
                  <div className="auth-input-wrapper">
                    <input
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

                <div className="auth-input-group">
                  <label htmlFor="login-password">Password</label>
                  <div className="auth-input-wrapper">
                    <input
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
                      className="auth-pw-toggle"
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
                  className="auth-submit-btn"
                  type="submit"
                  disabled={loginSubmitting}
                >
                  {loginSubmitting ? 'Memeriksa...' : 'Login'}
                </button>
              </form>

              <div className="auth-footer-links">
                <p className="auth-switch-link">
                  Belum punya akun?{' '}
                  <button type="button" className="auth-inline-link" onClick={switchToRegister}>
                    Daftar sekarang
                  </button>
                </p>
                <p className="auth-guest-link">
                  <Link to={from}>Kembali dan lanjut sebagai tamu</Link>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
