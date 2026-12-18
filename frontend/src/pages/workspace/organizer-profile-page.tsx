import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { OrganizerDetail } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatDate, patchData } from '../../features/workspace/workspace-api'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoAlertWarningClass,
  eoButtonPrimary,
  eoFieldWideClass,
  eoFormFooterClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoFormTextareaClass,
  eoHintClass,
  eoMetricClass,
  eoMetricsTwoClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
} from './event-organizer/ui'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './event-organizer/ui-components'

function OrganizerProfileForm({
  organizer,
  canEdit,
  onSaved,
}: {
  organizer: OrganizerDetail
  canEdit: boolean
  onSaved: () => void
}) {
  const [name, setName] = useState(organizer.name)
  const [description, setDescription] = useState(organizer.description ?? '')
  const [logoUrl, setLogoUrl] = useState(organizer.logoUrl ?? '')
  const [contactEmail, setContactEmail] = useState(organizer.contactEmail ?? '')
  const [contactPhone, setContactPhone] = useState(organizer.contactPhone ?? '')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      const payload: Record<string, unknown> = {}
      if (name.trim() !== organizer.name) payload.name = name.trim()
      if (description.trim() !== (organizer.description ?? '')) payload.description = description.trim() || null
      if (logoUrl.trim() !== (organizer.logoUrl ?? '')) payload.logoUrl = logoUrl.trim() || null
      if (contactEmail.trim() !== (organizer.contactEmail ?? '')) payload.contactEmail = contactEmail.trim()
      if (contactPhone.trim() !== (organizer.contactPhone ?? '')) payload.contactPhone = contactPhone.trim() || null

      if (Object.keys(payload).length === 0) {
        setNotice('Tidak ada perubahan untuk disimpan.')
        return
      }

      await patchData<OrganizerDetail>('/manage/organizer', payload)
      setNotice('Profil organizer berhasil disimpan.')
      onSaved()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="grid gap-4" onSubmit={saveProfile}>
      <div className={eoFormGridClass}>
        <label className={eoFormLabelClass}>
          Nama perusahaan / organisasi
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={150}
            disabled={!canEdit}
            required
            className={eoFormInputClass}
          />
        </label>
        <label className={eoFormLabelClass}>
          Email kontak
          <input
            type="email"
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            disabled={!canEdit}
            required
            className={eoFormInputClass}
          />
        </label>
        <label className={eoFormLabelClass}>
          Telepon kontak
          <input
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            inputMode="tel"
            pattern="[0-9+]{8,20}"
            title="Masukkan 8 sampai 20 angka atau tanda +."
            disabled={!canEdit}
            className={eoFormInputClass}
          />
        </label>
        <label className={eoFormLabelClass}>
          URL logo
          <input
            type="url"
            value={logoUrl}
            onChange={(event) => setLogoUrl(event.target.value)}
            placeholder="https://..."
            disabled={!canEdit}
            className={eoFormInputClass}
          />
        </label>
        <label className={`${eoFormLabelClass} ${eoFieldWideClass}`}>
          Deskripsi
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            rows={3}
            disabled={!canEdit}
            className={eoFormTextareaClass}
          />
        </label>
      </div>

      {actionError && <div className={eoAlertErrorClass} role="alert">{actionError}</div>}
      {notice && <div className={eoAlertSuccessClass} role="status">{notice}</div>}

      {canEdit && (
        <div className={eoFormFooterClass}>
          <p className={eoFormHintClass}>Perubahan hanya mencakup data yang Anda ubah.</p>
          <button className={eoButtonPrimary} type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan profil'}
          </button>
        </div>
      )}
    </form>
  )
}

export function OrganizerProfilePage() {
  const { user, syncProfile } = useAuth()
  const { data, loading, error, reload } = useApiQuery<OrganizerDetail>('/manage/organizer')

  if (!hasPermission(user, 'organizer.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const canEdit = user?.organizer?.memberRole === 'OWNER' || user?.organizer?.memberRole === 'MANAGER'
  const initialLoading = loading && !data
  const initialError = error && !data

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Profil organizer"
        description="Data ini tampil pada halaman event dan dipakai admin untuk verifikasi."
      />

      {initialLoading ? (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat profil organizer..." />
        </section>
      ) : initialError ? (
        <OrganizerErrorState message={error} onRetry={reload} />
      ) : !data ? (
        <section className={eoPanelClass}>
          <OrganizerEmptyState
            title="Profil organizer belum tersedia"
            description="Data organizer tidak ditemukan untuk akun ini."
          />
        </section>
      ) : (
        <>
          {error && <OrganizerErrorState message={error} onRetry={reload} />}

          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>{data.name}</h2>
                <p className={eoPanelDescClass}>Slug publik: {data.slug}</p>
              </div>
              <StatusPill status={data.status} className="self-start" />
            </div>

            <div className={eoPanelBodyClass}>
              {data.status === 'PENDING' && (
                <div className={eoAlertWarningClass} role="status">
                  Menunggu verifikasi admin. Event belum dapat dibuat sebelum organizer disetujui.
                </div>
              )}
              {data.status === 'SUSPENDED' && (
                <div className={eoAlertErrorClass} role="status">
                  Akun organizer ditangguhkan. Hubungi admin untuk mengaktifkan kembali.
                </div>
              )}
              {data.status === 'VERIFIED' && (
                <div className={eoAlertSuccessClass} role="status">
                  Terverifikasi{data.verifiedAt ? ` pada ${formatDate(data.verifiedAt)}` : ''}.
                </div>
              )}

              {!canEdit && (
                <p className={eoHintClass}>
                  Hanya owner dan manager organizer yang dapat mengubah profil ini.
                </p>
              )}

              <OrganizerProfileForm
                key={data.updatedAt}
                organizer={data}
                canEdit={canEdit}
                onSaved={() => {
                  reload()
                  void syncProfile().catch(() => undefined)
                }}
              />
            </div>
          </section>

          <section className={eoMetricsTwoClass} aria-label="Ringkasan organizer">
            <article className={eoMetricClass}>
              <span>Anggota</span>
              <strong>{data.members?.length ?? 0}</strong>
              <small>Termasuk owner</small>
            </article>
            <article className={eoMetricClass}>
              <span>Rekening</span>
              <strong>{data.bankAccounts?.length ?? 0}</strong>
              <small>Dipakai untuk pencairan</small>
            </article>
          </section>
        </>
      )}
    </div>
  )
}
