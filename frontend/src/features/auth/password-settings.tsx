import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../api/client'
import { updateAccountProfile } from './auth-api'
import type { AuthUser } from './auth-session'

const focusRing =
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.28)]'
const defaultPanelClass =
  'min-w-0 rounded-md border border-line bg-white p-[26px] [@media(max-width:640px)]:px-[15px] [@media(max-width:640px)]:py-[19px]'
const defaultHeaderClass =
  'mb-[23px] flex items-start justify-between gap-4 [@media(max-width:640px)]:mb-[18px]'
const defaultTitleClass =
  'mb-[5px] mt-[7px] font-[800] text-[22px] leading-[1.3] tracking-[-0.45px] text-ink [@media(max-width:640px)]:text-[20px]'
const defaultDescClass = 'm-0 max-w-[560px] text-xs leading-[1.6] text-muted'
const defaultStateBaseClass =
  'mb-[18px] grid justify-items-start gap-[10px] rounded-[8px] border px-[15px] py-[13px] text-xs leading-[1.55]'
const defaultStateErrorClass = `${defaultStateBaseClass} border-[#efc9c7] bg-[#fff8f7] text-[#8f302a]`
const defaultStateSuccessClass = `${defaultStateBaseClass} border-[#b7e5c7] bg-[#f4fbf6] text-[#28643d]`
const defaultLabelClass = 'grid gap-[7px] text-xs font-bold text-ink'
const defaultInputClass =
  `min-h-[46px] w-full min-w-0 rounded-[7px] border border-line-strong bg-white px-3 py-[10px] text-[13px] text-ink ${focusRing}`
const defaultFormClass = 'grid max-w-[480px] gap-[18px]'
const defaultHelperClass =
  'm-0 text-[11px] font-normal leading-[1.5] text-muted'
const defaultButtonClass =
  `inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border border-transparent bg-brand-deep px-4 text-center text-xs font-[750] text-white transition-[background,border-color,color] duration-[140ms] hover:enabled:bg-brand-deep-hover disabled:cursor-wait disabled:opacity-65 ${focusRing}`

const workspacePanelClass =
  'min-w-0 overflow-hidden rounded-[8px] border border-line bg-white shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
const workspaceHeaderClass =
  'flex items-start justify-between gap-4 border-b border-line-light px-5 py-[18px] [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch'
const workspaceTitleClass = 'm-0 text-[15px] font-[650] tracking-[-0.01em] text-brand-navy'
const workspaceDescClass = 'mb-0 mt-1 text-xs leading-[1.45] text-subtle'
const workspaceBodyClass = 'grid gap-4 px-5 py-5 [@media(max-width:760px)]:px-4'
const workspaceStateBaseClass =
  'grid justify-items-start gap-[10px] rounded-[6px] border px-[14px] py-3 text-xs leading-[1.55]'
const workspaceStateErrorClass =
  `${workspaceStateBaseClass} border-[#f1caca] bg-[#fff3f3] text-[#9c3438]`
const workspaceStateSuccessClass =
  `${workspaceStateBaseClass} border-[#cce8d8] bg-[#effaf4] text-[#236942]`
const workspaceLabelClass = 'grid gap-[6px] text-xs font-semibold text-brand-navy'
const workspaceInputClass =
  'min-h-11 w-full min-w-0 rounded-[8px] border border-[#d6e0ec] bg-white px-3 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const workspaceFormClass = 'grid max-w-[480px] gap-4'
const workspaceHelperClass = 'm-0 text-[11px] leading-[1.5] font-normal text-subtle'
const workspaceButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'

export function PasswordSettings({
  onUserUpdated,
  variant = 'default',
}: {
  onUserUpdated: (user: AuthUser) => void
  variant?: 'default' | 'workspace'
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const isWorkspace = variant === 'workspace'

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
      className={isWorkspace ? workspacePanelClass : defaultPanelClass}
      aria-labelledby="security-panel-title"
    >
      <div className={isWorkspace ? workspaceHeaderClass : defaultHeaderClass}>
        <div>
          {!isWorkspace && (
            <span className="text-[10px] font-extrabold tracking-[0.08em] text-brand-deep">AKSES AKUN</span>
          )}
          <h2
            id="security-panel-title"
            className={isWorkspace ? workspaceTitleClass : defaultTitleClass}
          >
            Ubah password
          </h2>
          <p className={isWorkspace ? workspaceDescClass : defaultDescClass}>
            Masukkan password saat ini untuk membuat password baru.
          </p>
        </div>
      </div>

      <div className={isWorkspace ? workspaceBodyClass : undefined}>
        {notice && (
          <div className={isWorkspace ? workspaceStateSuccessClass : defaultStateSuccessClass} role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className={isWorkspace ? workspaceStateErrorClass : defaultStateErrorClass} role="alert">
            {error}
          </div>
        )}
        <form className={isWorkspace ? workspaceFormClass : defaultFormClass} onSubmit={handleSubmit}>
          <label className={isWorkspace ? workspaceLabelClass : defaultLabelClass}>
            Password saat ini
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              className={isWorkspace ? workspaceInputClass : defaultInputClass}
            />
          </label>
          <label className={isWorkspace ? workspaceLabelClass : defaultLabelClass}>
            Password baru
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={100}
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              required
              className={isWorkspace ? workspaceInputClass : defaultInputClass}
            />
          </label>
          <label className={isWorkspace ? workspaceLabelClass : defaultLabelClass}>
            Ulangi password baru
            <input
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={100}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
              className={isWorkspace ? workspaceInputClass : defaultInputClass}
            />
          </label>
          <p className={isWorkspace ? workspaceHelperClass : defaultHelperClass}>
            Gunakan minimal 8 karakter. Jangan gunakan password yang sama dengan akun lain.
          </p>
          <div className="pt-[2px]">
            <button
              type="submit"
              className={isWorkspace ? workspaceButtonClass : defaultButtonClass}
              disabled={saving}
            >
              {saving ? 'Memperbarui...' : 'Perbarui password'}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}
