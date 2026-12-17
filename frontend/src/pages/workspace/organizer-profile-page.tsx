import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { OrganizerDetail } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { formatDate, patchData } from '../../features/workspace/workspace-api'

const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const sectionTextClass = 'm-0 text-[13px] font-normal leading-[1.5] text-subtle'
const formGridClass =
  'mx-0 mt-0 mb-5 grid grid-cols-3 gap-[13px] rounded-[8px] bg-[#f6f8fb] p-4 [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:p-3'
const formLabelClass = 'text-[11px] font-bold'
const formInputClass =
  'mt-[6px] min-h-[42px] w-full rounded-[6px] border border-[#dce4ee] bg-white px-[11px] py-[9px] text-xs text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const fieldWideClass = 'col-span-2 [@media(max-width:680px)]:col-auto'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const alertBaseClass = 'm-0 rounded-[6px] px-[14px] py-3 text-xs'
const alertWarningClass = `${alertBaseClass} border border-[#f0dfb8] bg-[#fff8e8] text-[#8d5c08]`
const alertErrorClass = `${alertBaseClass} border border-[#f1caca] bg-[#fff3f3] text-[#9c3438]`
const alertSuccessClass = `${alertBaseClass} border border-[#cce8d8] bg-[#effaf4] text-[#236942]`
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
const metricsCompactClass =
  'grid grid-cols-2 gap-[14px] [@media(max-width:680px)]:grid-cols-1'
const metricClass =
  'grid min-h-24 content-center gap-[6px] rounded-[8px] border border-line bg-white p-[16px_18px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:min-h-20'
const metricLabelClass = 'text-[11px] font-[450] text-subtle'
const metricValueClass = 'text-[22px] font-semibold tracking-[-0.02em] text-brand-navy'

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
    <>
      <form className={formGridClass} onSubmit={saveProfile}>
        <label className={formLabelClass}>
          Nama perusahaan / organisasi
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={150}
            disabled={!canEdit}
            required
            className={formInputClass}
          />
        </label>
        <label className={formLabelClass}>
          Email kontak
          <input
            type="email"
            value={contactEmail}
            onChange={(event) => setContactEmail(event.target.value)}
            disabled={!canEdit}
            required
            className={formInputClass}
          />
        </label>
        <label className={formLabelClass}>
          Telepon kontak
          <input
            value={contactPhone}
            onChange={(event) => setContactPhone(event.target.value)}
            inputMode="tel"
            pattern="[0-9+]{8,20}"
            title="Masukkan 8 sampai 20 angka atau tanda +."
            disabled={!canEdit}
            className={formInputClass}
          />
        </label>
        <label className={formLabelClass}>
          URL logo
          <input
            type="url"
            value={logoUrl}
            onChange={(event) => setLogoUrl(event.target.value)}
            placeholder="https://..."
            disabled={!canEdit}
            className={formInputClass}
          />
        </label>
        <label className={`${formLabelClass} ${fieldWideClass}`}>
          Deskripsi
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            rows={3}
            disabled={!canEdit}
            className={`${formInputClass} resize-y`}
          />
        </label>
        {canEdit && (
          <button className={primaryButtonClass} type="submit" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan profil'}
          </button>
        )}
      </form>

      <Notice message={actionError} tone="error" />
      <Notice message={notice} />
    </>
  )
}

export function OrganizerProfilePage() {
  const { user, syncProfile } = useAuth()
  const { data, loading, error, reload } = useApiQuery<OrganizerDetail>('/manage/organizer')

  if (!hasPermission(user, 'organizer.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const canEdit = user?.organizer?.memberRole === 'OWNER' || user?.organizer?.memberRole === 'MANAGER'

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
            <section className={panelClass}>
              <div className={sectionHeadingClass}>
                <div>
                  <span>STATUS AKUN</span>
                  <h2 className={sectionTitleClass}>{data.name}</h2>
                  <p className={sectionTextClass}>Slug publik: {data.slug}</p>
                </div>
                <StatusPill status={data.status} />
              </div>

              {data.status === 'PENDING' && (
                <div className={alertWarningClass} role="status">
                  Menunggu verifikasi admin. Event belum dapat dibuat sebelum organizer disetujui.
                </div>
              )}
              {data.status === 'SUSPENDED' && (
                <div className={alertErrorClass} role="status">
                  Akun organizer ditangguhkan. Hubungi admin untuk mengaktifkan kembali.
                </div>
              )}
              {data.status === 'VERIFIED' && (
                <div className={alertSuccessClass} role="status">
                  Terverifikasi{data.verifiedAt ? ` pada ${formatDate(data.verifiedAt)}` : ''}.
                </div>
              )}

              {!canEdit && (
                <p className={hintClass}>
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
            </section>

            <section className={metricsCompactClass}>
              <article className={metricClass}>
                <span className={metricLabelClass}>Anggota</span>
                <strong className={metricValueClass}>{data.members?.length ?? 0}</strong>
                <small className={metricLabelClass}>Termasuk owner</small>
              </article>
              <article className={metricClass}>
                <span className={metricLabelClass}>Rekening</span>
                <strong className={metricValueClass}>{data.bankAccounts?.length ?? 0}</strong>
                <small className={metricLabelClass}>Dipakai untuk pencairan</small>
              </article>
            </section>
          </>
        )}
      </DataState>
    </WorkspacePage>
  )
}
