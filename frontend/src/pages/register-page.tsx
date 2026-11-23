import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { resendVerificationEmail } from '../features/auth/auth-api'
import { useAuth } from '../features/auth/auth-hook'

type RegisterLocationState = {
  from?: string
}

type RegistrationNotice = {
  email: string
  emailVerificationSent: boolean
}

export function RegisterPage() {
  const { user, signUp } = useAuth()
  const location = useLocation()
  const from = (location.state as RegisterLocationState | null)?.from ?? '/'
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [registration, setRegistration] = useState<RegistrationNotice | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  if (user && !registration) {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (password !== passwordConfirmation) {
      setError('Konfirmasi password belum sama.')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const result = await signUp({
        name: name.trim(),
        email: email.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        password,
      })
      setRegistration({
        email: result.user.email,
        emailVerificationSent: result.emailVerificationSent,
      })
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResendVerification = async () => {
    setResending(true)
    setError('')
    setMessage('')
    try {
      const result = await resendVerificationEmail()
      setMessage(result.sent
        ? `Tautan verifikasi dikirim ulang ke ${registration?.email}.`
        : 'Email verifikasi belum berhasil dikirim. Coba lagi nanti.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setResending(false)
    }
  }

  if (registration) {
    return (
      <section className="shell flow-page">
        <div className="flow-card register-card" aria-live="polite">
          <span className="eyebrow">AKUN EVENTTIXX</span>
          <h1>Akun berhasil dibuat</h1>
          <p className="flow-muted">
            {registration.emailVerificationSent
              ? `Tautan verifikasi telah dikirim ke ${registration.email}.`
              : `Akun untuk ${registration.email} sudah dibuat, tetapi email verifikasi belum terkirim.`}
          </p>
          {registration.emailVerificationSent && (
            <p className="register-resend-note">Belum menerima email verifikasi?</p>
          )}
          <button
            className="button flow-submit register-resend-button"
            type="button"
            onClick={handleResendVerification}
            disabled={resending}
          >
            {resending ? 'Mengirim ulang...' : 'Kirim ulang email verifikasi'}
          </button>
          {error && <div className="notice-card notice-error" role="alert">{error}</div>}
          {message && <div className="notice-card status-success" role="status">{message}</div>}
          <Link className="button button-primary flow-submit register-continue-button" to={from}>
            {from === '/' ? 'Lanjut ke daftar event' : 'Lanjutkan'}
          </Link>
        </div>
      </section>
    )
  }

  return (
    <section className="shell flow-page">
      <div className="flow-card register-card">
        <span className="eyebrow">AKUN EVENTTIXX</span>
        <h1>Buat akun customer</h1>
        <p className="flow-muted">
          Simpan data akun untuk pembelian berikutnya. Anda tetap bisa checkout sebagai tamu.
        </p>

        {error && <div className="notice-card notice-error" role="alert">{error}</div>}

        <form className="flow-form" onSubmit={handleSubmit}>
          <label>
            Nama lengkap
            <input
              type="text"
              autoComplete="name"
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Nomor telepon <span className="register-optional-label">(opsional)</span>
            <input
              type="tel"
              autoComplete="tel"
              placeholder="08xxxxxxxxxx"
              pattern="[0-9+]{8,20}"
              title="Masukkan 8 sampai 20 angka atau tanda +."
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={100}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <label>
            Konfirmasi password
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={100}
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              required
            />
          </label>
          <button className="button button-primary flow-submit" type="submit" disabled={submitting}>
            {submitting ? 'Membuat akun...' : 'Daftar'}
          </button>
        </form>

        <p className="login-register-link">
          Sudah punya akun? <Link className="text-link" to="/login" state={{ from }}>Masuk</Link>
        </p>
      </div>
    </section>
  )
}
