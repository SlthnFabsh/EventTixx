import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'

export function RegisterOrganizerPage() {
  const { user, signUpOrganizer } = useAuth()
  const navigate = useNavigate()
  const [organizerName, setOrganizerName] = useState('')
  const [organizerPhone, setOrganizerPhone] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  if (user) {
    return <Navigate to="/workspace" replace />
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
      await signUpOrganizer({
        name: name.trim(),
        email: email.trim(),
        ...(phone.trim() ? { phone: phone.trim() } : {}),
        password,
        organizerName: organizerName.trim(),
        ...(organizerPhone.trim() ? { organizerPhone: organizerPhone.trim() } : {}),
      })
      navigate('/workspace/organizer', { replace: true })
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-stage">
      <div className="auth-card-frame is-register">
        <div className="auth-panel-visual">
          <div className="auth-mascot-wrap">
            <img src="/kucing-laptop.webp" alt="Maskot EventTixx" className="auth-mascot-img" />
          </div>
          <div className="auth-visual-caption">
            <span className="auth-visual-tag">EventTixx</span>
            <p>Kelola event, pantau penjualan, cairkan dana</p>
          </div>
        </div>

        <div className="auth-panel-form">
          <div className="auth-form-content">
            <div className="auth-form-header">
              <h1 className="auth-title">Daftar sebagai organizer</h1>
              <p className="auth-subtitle">
                Akun organizer ditinjau admin sebelum event dapat diterbitkan.
              </p>
            </div>

            {error && <div className="auth-notice notice-error" role="alert">{error}</div>}

            <form className="auth-form-body" onSubmit={handleSubmit}>
              <div className="auth-input-group">
                <label htmlFor="org-name">Nama organizer</label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-name"
                    type="text"
                    autoComplete="organization"
                    minLength={2}
                    maxLength={150}
                    placeholder="Nama badan usaha atau komunitas"
                    value={organizerName}
                    onChange={(event) => setOrganizerName(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-phone">
                  Telepon organizer <span className="auth-label-opt">(opsional)</span>
                </label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-phone"
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    pattern="[0-9+]{8,20}"
                    title="Masukkan 8 sampai 20 angka atau tanda +."
                    value={organizerPhone}
                    onChange={(event) => setOrganizerPhone(event.target.value)}
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-owner-name">Nama penanggung jawab</label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-owner-name"
                    type="text"
                    autoComplete="name"
                    minLength={2}
                    maxLength={100}
                    placeholder="Nama lengkap"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-email">Email</label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-owner-phone">
                  Nomor telepon <span className="auth-label-opt">(opsional)</span>
                </label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-owner-phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="08xxxxxxxxxx"
                    pattern="[0-9+]{8,20}"
                    title="Masukkan 8 sampai 20 angka atau tanda +."
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-password">Password</label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={100}
                    placeholder="Minimal 8 karakter"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="auth-input-group">
                <label htmlFor="org-password-confirmation">Konfirmasi password</label>
                <div className="auth-input-wrapper">
                  <input
                    id="org-password-confirmation"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    maxLength={100}
                    placeholder="Ulangi password"
                    value={passwordConfirmation}
                    onChange={(event) => setPasswordConfirmation(event.target.value)}
                    required
                  />
                </div>
              </div>

              <button className="auth-submit-btn" type="submit" disabled={submitting}>
                {submitting ? 'Mendaftarkan organizer...' : 'Daftar organizer'}
              </button>
            </form>

            <div className="auth-footer-links">
              <p className="auth-switch-link">
                Ingin membeli tiket saja?{' '}
                <Link className="auth-inline-link" to="/register">Daftar sebagai pembeli</Link>
              </p>
              <p className="auth-guest-link">
                Sudah punya akun? <Link to="/login">Masuk di sini</Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
