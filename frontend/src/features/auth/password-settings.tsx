import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../api/client'
import { updateAccountProfile } from './auth-api'
import type { AuthUser } from './auth-session'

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
    <section className="profile-panel" aria-labelledby="security-panel-title">
      <div className="profile-panel-heading">
        <div>
          <span className="profile-kicker">AKSES AKUN</span>
          <h2 id="security-panel-title">Ubah password</h2>
          <p>Masukkan password saat ini untuk membuat password baru.</p>
        </div>
      </div>

      {notice && <div className="profile-state profile-state-success" role="status">{notice}</div>}
      {error && <div className="profile-state profile-state-error" role="alert">{error}</div>}
      <form className="profile-form profile-security-form" onSubmit={handleSubmit}>
        <label>
          Password saat ini
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </label>
        <label>
          Password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
          />
        </label>
        <label>
          Ulangi password baru
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={100}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            required
          />
        </label>
        <p className="profile-form-help">Gunakan minimal 8 karakter. Jangan gunakan password yang sama dengan akun lain.</p>
        <div className="profile-form-actions">
          <button type="submit" className="profile-button profile-button-primary" disabled={saving}>
            {saving ? 'Memperbarui...' : 'Perbarui password'}
          </button>
        </div>
      </form>
    </section>
  )
}
