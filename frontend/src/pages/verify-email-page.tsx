import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getErrorMessage } from '../api/client'
import { verifyEmail, type VerifyEmailResult } from '../features/auth/auth-api'

const shellClass =
  'mx-auto w-[min(1180px,calc(100%_-_64px))] [@media(max-width:900px)]:w-[min(100%_-_44px,700px)] [@media(max-width:640px)]:w-[calc(100%_-_36px)]'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-[14px] rounded-sm border-0 bg-brand-deep px-[19px] text-xs font-bold text-white shadow-[0_8px_18px_rgba(11,98,168,0.18)] transition-[background,transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-brand-deep-hover hover:shadow-[0_10px_24px_rgba(11,98,168,0.25)] active:translate-y-px'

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
    <section className={`${shellClass} min-h-[65vh] py-9 pb-20 [@media(max-width:640px)]:py-6 [@media(max-width:640px)]:pb-12`}>
      <div
        className="mx-auto mt-6 w-[min(100%,680px)] max-w-[520px] rounded-md border border-line bg-white p-[26px] [@media(max-width:640px)]:px-4 [@media(max-width:640px)]:py-5"
        aria-live="polite"
      >
        <span className="text-[9px] font-extrabold tracking-[1.45px] text-brand-deep">VERIFIKASI EMAIL</span>
        <h1 className="mt-[10px] mb-[6px] font-heading text-[25px] leading-[1.3] font-extrabold tracking-[-0.7px] [@media(max-width:640px)]:text-[22px]">
          Verifikasi akun
        </h1>
        {token && !currentVerification && (
          <p className="text-xs leading-[1.65] text-muted" role="status">
            Memeriksa tautan verifikasi...
          </p>
        )}
        {error && (
          <div
            className="mt-[26px] rounded-[10px] border border-[#f2d6d6] bg-[#fffafa] px-6 py-[22px] text-[13px] text-[#9b4545]"
            role="alert"
          >
            {error}
          </div>
        )}
        {result?.emailVerified && (
          <div
            className="mt-[26px] rounded-[10px] border border-[#b7e5c7] bg-[#f5fff8] px-6 py-[22px] text-[13px] text-[#28643d]"
            role="status"
          >
            Email berhasil diverifikasi.
            {result.claimedOrders > 0 && ` ${result.claimedOrders} order sebelumnya telah dikaitkan ke akun Anda.`}
          </div>
        )}
        <Link className={`${primaryButtonClass} mt-[18px] min-h-[46px] w-full disabled:cursor-not-allowed disabled:opacity-65`} to="/login">
          Masuk ke akun
        </Link>
      </div>
    </section>
  )
}
