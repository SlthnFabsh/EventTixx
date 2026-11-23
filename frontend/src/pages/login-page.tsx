import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { useAuth } from '../features/auth/auth-hook'

type LoginLocationState = {
  from?: string
}

export function LoginPage() {
  const { user, signIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const from = (location.state as LoginLocationState | null)?.from ?? '/'

  if (user) {
    return <Navigate to={from} replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      await signIn(email, password)
      navigate(from, { replace: true })
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="shell flow-page login-page">
      <div className="flow-card login-card">
        <span className="eyebrow">AKUN EVENTTIXX</span>
        <h1>Masuk ke akun</h1>
        <p className="flow-muted">Masuk untuk checkout dengan data akun. Ingin langsung membeli? Checkout tamu tetap tersedia.</p>

        {error && <div className="notice-card notice-error" role="alert">{error}</div>}

        <form className="flow-form" onSubmit={handleSubmit}>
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
            Password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          <button className="button button-primary flow-submit" type="submit" disabled={submitting}>
            {submitting ? 'Memeriksa akun...' : 'Masuk'}
          </button>
        </form>

        <p className="login-guest-link">
          <Link className="text-link" to={from}>Kembali dan lanjut sebagai tamu</Link>
        </p>
        <p className="login-register-link">
          Belum punya akun? <Link className="text-link" to="/register" state={{ from }}>Daftar</Link>
        </p>
      </div>
    </section>
  )
}
