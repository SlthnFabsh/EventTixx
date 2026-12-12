import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { OrganizerDetail } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatDate, patchData } from '../../features/workspace/workspace-api'

export function OrganizerProfilePage() {
  const { user, syncProfile } = useAuth()
  const { data, loading, error, reload } = useApiQuery<OrganizerDetail>('/manage/organizer')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!data) return
    setName(data.name)
    setDescription(data.description ?? '')
    setLogoUrl(data.logoUrl ?? '')
    setContactEmail(data.contactEmail ?? '')
    setContactPhone(data.contactPhone ?? '')
  }, [data])

  if (!hasPermission(user, 'organizer.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const canEdit = user?.organizer?.memberRole === 'OWNER' || user?.organizer?.memberRole === 'MANAGER'

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!data) return
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const payload: Record<string, unknown> = {}
      if (name.trim() !== data.name) payload.name = name.trim()
      if (description.trim() !== (data.description ?? '')) payload.description = description.trim() || null
      if (logoUrl.trim() !== (data.logoUrl ?? '')) payload.logoUrl = logoUrl.trim() || null
      if (contactEmail.trim() !== (data.contactEmail ?? '')) payload.contactEmail = contactEmail.trim()
      if (contactPhone.trim() !== (data.contactPhone ?? '')) payload.contactPhone = contactPhone.trim() || null

      if (Object.keys(payload).length === 0) {
        setNotice('Tidak ada perubahan untuk disimpan.')
        return
      }

      await patchData<OrganizerDetail>('/manage/organizer', payload)
      setNotice('Profil organizer berhasil disimpan.')
      reload()
      await syncProfile().catch(() => undefined)
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="IDENTITAS ORGANIZER"
        title="Profil organizer"
        description="Data ini tampil pada halaman event dan dipakai admin untuk verifikasi."
      />

      <DataState loading={loading} error={error} empty={!data}>
        {data && (
          <>
            <section className="workspace-panel">
              <div className="workspace-section-heading">
                <div>
                  <span className="workspace-eyebrow">STATUS AKUN</span>
                  <h2>{data.name}</h2>
                  <p>Slug publik: {data.slug}</p>
                </div>
                <StatusPill status={data.status} />
              </div>

              {data.status === 'PENDING' && (
                <div className="workspace-alert workspace-alert-warning" role="status">
                  Menunggu verifikasi admin. Event belum dapat dibuat sebelum organizer disetujui.
                </div>
              )}
              {data.status === 'SUSPENDED' && (
                <div className="workspace-alert workspace-alert-error" role="status">
                  Akun organizer ditangguhkan. Hubungi admin untuk mengaktifkan kembali.
                </div>
              )}
              {data.status === 'VERIFIED' && (
                <div className="workspace-alert workspace-alert-success" role="status">
                  Terverifikasi{data.verifiedAt ? ` pada ${formatDate(data.verifiedAt)}` : ''}.
                </div>
              )}

              {!canEdit && (
                <p className="workspace-hint">
                  Hanya owner dan manager organizer yang dapat mengubah profil ini.
                </p>
              )}

              <form className="workspace-form-grid" onSubmit={saveProfile}>
                <label>
                  Nama organizer
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    minLength={2}
                    maxLength={150}
                    disabled={!canEdit}
                    required
                  />
                </label>
                <label>
                  Email kontak
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(event) => setContactEmail(event.target.value)}
                    disabled={!canEdit}
                    required
                  />
                </label>
                <label>
                  Telepon kontak
                  <input
                    value={contactPhone}
                    onChange={(event) => setContactPhone(event.target.value)}
                    inputMode="tel"
                    pattern="[0-9+]{8,20}"
                    title="Masukkan 8 sampai 20 angka atau tanda +."
                    disabled={!canEdit}
                  />
                </label>
                <label>
                  URL logo
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(event) => setLogoUrl(event.target.value)}
                    placeholder="https://..."
                    disabled={!canEdit}
                  />
                </label>
                <label className="workspace-field-wide">
                  Deskripsi
                  <textarea
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    disabled={!canEdit}
                  />
                </label>
                {canEdit && (
                  <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>
                    {saving ? 'Menyimpan...' : 'Simpan profil'}
                  </button>
                )}
              </form>

              <Notice message={actionError} tone="error" />
              <Notice message={notice} />
            </section>

            <section className="workspace-metrics workspace-metrics-compact">
              <article className="workspace-metric">
                <span>Anggota</span>
                <strong>{data.members?.length ?? 0}</strong>
                <small>Termasuk owner</small>
              </article>
              <article className="workspace-metric">
                <span>Rekening</span>
                <strong>{data.bankAccounts?.length ?? 0}</strong>
                <small>Dipakai untuk pencairan</small>
              </article>
            </section>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
