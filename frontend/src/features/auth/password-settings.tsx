import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../api/client'
import { updateAccountProfile } from './auth-api'
import type { AuthUser } from './auth-session'

const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.28)]'
const stateBaseClass =
  'mb-[18px] grid justify-items-start gap-[10px] rounded-[8px] border px-[15px] py-[13px] text-xs leading-[1.55]'
const stateErrorClass = `${stateBaseClass} border-[#efc9c7] bg-[#fff8f7] text-[#8f302a]`
const stateSuccessClass = `${stateBaseClass} border-[#b7e5c7] bg-[#f4fbf6] text-[#28643d]`
const labelClass = 'grid gap-[7px] text-xs font-bold text-ink'
const inputClass =
  `min-h-[46px] w-full min-w-0 rounded-[7px] border border-line-strong bg-white px-3 py-[10px] text-[13px] text-ink ${focusRing}`

export function PasswordSettings({ onUserUpdated }: { onUserUpdated: (user: AuthUser) => void }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword !== confirmation) {
      setError('Konfirmasi password baru belum sama.')
      return
    }

    setSaving(true)
    try {
      const updated = await updateAccountProfile({
        oldPassword: currentPassword,
        newPassword,
      })
      onUserUpdated(updated)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      setNotice('Password berhasil diperbarui.')
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      className="min-w-0 rounded-md border border-line bg-white p-[26px] [@media(max-width:640px)]:px-[15px] [@media(max-width:640px)]:py-[19px]"
      aria-labelledby="security-panel-title"
    >
      <div className="mb-[23px] flex items-start justify-between gap-4 [@media(max-width:640px)]:mb-[18px]">
        <div>
          <span className="text-[10px] font-extrabold tracking-[0.08em] text-brand-deep">AKSES AKUN</span>
          <h2
            id="security-panel-title"
            className="mb-[5px] mt-[7px] font-[800] text-[22px] leading-[1.3] tracking-[-0.45px] text-ink [@media(max-width:640px)]:text-[20px]"
          >
            Ubah password
          </h2>
          <p className="m-0 max-w-[560px] text-xs leading-[1.6] text-muted">
            Masukkan password saat ini untuk membuat password baru.
          </p>
        </div>
      </div>

      {notice && <div className={stateSuccessClass} role="status">{notice}</div>}
      {error && <div className={stateErrorClass} role="alert">{error}</div>}
      <form className="grid max-w-[480px] gap-[18px]" onSubmit={handleSubmit}>
        <label className={labelClass}>
          Password saat ini
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            className={inputClass}
          />
        </label>
        <label className={labelClass}>
          Ulangi password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
            className={inputClass}
          />
        </label>
        <p className="m-0 text-[11px] font-normal leading-[1.5] text-muted">
          Gunakan minimal 8 karakter. Jangan gunakan password yang sama dengan akun lain.
        </p>
        <div className="pt-[2px]">
          <button
            type="submit"
            className={`inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border border-transparent bg-brand-deep px-4 text-center text-xs font-[750] text-white transition-[background,border-color,color] duration-[140ms] hover:enabled:bg-brand-deep-hover disabled:cursor-wait disabled:opacity-65 ${focusRing}`}
            disabled={saving}
          >
            {saving ? 'Memperbarui...' : 'Perbarui password'}
          </button>
        </div>
      </form>
    </section>
  )
}
