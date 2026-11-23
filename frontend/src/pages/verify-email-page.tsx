import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { verifyEmail, type VerifyEmailResult } from '../features/auth/auth-api'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [verification, setVerification] = useState<{
    token: string
    result?: VerifyEmailResult
    error?: string
  } | null>(null)

  useEffect(() => {
    if (!token) return

    let active = true
    verifyEmail(token)
      .then((result) => {
        if (active) setVerification({ token, result })
      })
      .catch((cause: unknown) => {
        if (active) setVerification({ token, error: getErrorMessage(cause) })
      })
    return () => {
      active = false
    }
  }, [token])

  const currentVerification = verification?.token === token ? verification : null
  const result = currentVerification?.result
  const error = !token
    ? 'Tautan verifikasi tidak lengkap. Buka kembali tautan dari email Anda.'
    : currentVerification?.error

  return (
    <section className="shell flow-page">
      <div className="flow-card register-card" aria-live="polite">
        <span className="eyebrow">VERIFIKASI EMAIL</span>
        <h1>Verifikasi akun</h1>
        {token && !currentVerification && <p className="flow-muted" role="status">Memeriksa tautan verifikasi...</p>}
        {error && <div className="notice-card notice-error" role="alert">{error}</div>}
        {result?.emailVerified && (
          <div className="notice-card status-success" role="status">
            Email berhasil diverifikasi.
            {result.claimedOrders > 0 && ` ${result.claimedOrders} order sebelumnya telah dikaitkan ke akun Anda.`}
          </div>
        )}
        <Link className="button button-primary flow-submit register-continue-button" to="/login">
          Masuk ke akun
        </Link>
      </div>
    </section>
  )
}
