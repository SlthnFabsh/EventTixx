import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { MemberRole, OrganizerMember } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { deleteData, formatDate, patchData, postData } from '../../features/workspace/workspace-api'
import {
  eoAlertErrorClass,
  eoAlertSuccessClass,
  eoButtonPrimary,
  eoCardClass,
  eoCardFootClass,
  eoCardListClass,
  eoCardMetaClass,
  eoCardTitleClass,
  eoCellStrongClass,
  eoDangerTextButtonClass,
  eoFormFooterClass,
  eoFormGridClass,
  eoFormHintClass,
  eoFormInputClass,
  eoFormLabelClass,
  eoHintClass,
  eoPageClass,
  eoPanelBodyClass,
  eoPanelClass,
  eoPanelDescClass,
  eoPanelHeadClass,
  eoPanelTitleClass,
  eoTableClass,
  eoTableWrapClass,
} from './event-organizer/ui'
import {
  OrganizerEmptyState,
  OrganizerErrorState,
  OrganizerPageHeader,
  OrganizerPanelLoading,
} from './event-organizer/ui-components'

const roleLabels: Record<MemberRole, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  FINANCE: 'Finance',
  GATE: 'Gate officer',
}

export function OrganizerMembersPage() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useApiQuery<OrganizerMember[]>('/manage/organizer/members')
  const [email, setEmail] = useState('')
  const [memberRole, setMemberRole] = useState<MemberRole>('MANAGER')
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  if (!hasPermission(user, 'organizer.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const isOwner = user?.organizer?.memberRole === 'OWNER'
  const members = data ?? []
  const initialLoading = loading && !data
  const initialError = error && !data

  const addMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<OrganizerMember>('/manage/organizer/members', {
        email: email.trim(),
        memberRole,
      })
      setEmail('')
      setNotice('Anggota berhasil ditambahkan.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const changeRole = async (member: OrganizerMember, nextRole: MemberRole) => {
    setActionError('')
    setNotice('')
    try {
      await patchData<OrganizerMember>(`/manage/organizer/members/${member.userId}`, { memberRole: nextRole })
      setNotice('Peran anggota diperbarui.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const removeMember = async (member: OrganizerMember) => {
    if (!window.confirm(`Keluarkan ${member.user.name} dari organizer?`)) return
    setActionError('')
    setNotice('')
    try {
      await deleteData(`/manage/organizer/members/${member.userId}`)
      setNotice('Anggota dikeluarkan.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const roleSelect = (member: OrganizerMember) => (
    <select
      value={member.memberRole}
      onChange={(event) => void changeRole(member, event.target.value as MemberRole)}
      aria-label={`Peran ${member.user.name}`}
      className={`${eoFormInputClass} min-w-[130px]`}
    >
      {(['MANAGER', 'FINANCE', 'GATE'] as MemberRole[]).map((role) => (
        <option key={role} value={role}>{roleLabels[role]}</option>
      ))}
    </select>
  )

  return (
    <div className={eoPageClass}>
      <OrganizerPageHeader
        title="Anggota organizer"
        description="Setiap anggota memakai akun EventTixx yang sudah terdaftar."
      />

      {initialLoading ? (
        <section className={eoPanelClass}>
          <OrganizerPanelLoading message="Memuat daftar anggota..." />
        </section>
      ) : initialError ? (
        <OrganizerErrorState message={error} onRetry={reload} />
      ) : (
        <>
          {actionError && <div className={eoAlertErrorClass} role="alert">{actionError}</div>}
          {notice && <div className={eoAlertSuccessClass} role="status">{notice}</div>}
          {error && <OrganizerErrorState message={error} onRetry={reload} />}

          <section className={eoPanelClass}>
            <div className={eoPanelHeadClass}>
              <div>
                <h2 className={eoPanelTitleClass}>Tim yang punya akses</h2>
                <p className={eoPanelDescClass}>Kelola peran dan akses anggota organizer.</p>
              </div>
            </div>

            {members.length === 0 ? (
              <OrganizerEmptyState
                title="Belum ada anggota"
                description="Tambahkan anggota untuk memberi akses ke dashboard organizer."
              />
            ) : (
              <>
                <div className={eoTableWrapClass}>
                  <table className={eoTableClass}>
                    <thead>
                      <tr>
                        <th>Nama</th>
                        <th>Email</th>
                        <th>Status akun</th>
                        <th>Peran</th>
                        <th>Sejak</th>
                        <th>Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((member) => (
                        <tr key={member.userId}>
                          <td><span className={eoCellStrongClass}>{member.user.name}</span></td>
                          <td className="[overflow-wrap:anywhere]">{member.user.email}</td>
                          <td><StatusPill status={member.user.status} /></td>
                          <td>
                            {isOwner && member.memberRole !== 'OWNER'
                              ? roleSelect(member)
                              : roleLabels[member.memberRole]}
                          </td>
                          <td>{formatDate(member.createdAt)}</td>
                          <td>
                            {isOwner && member.userId !== user?.id ? (
                              <button
                                className={eoDangerTextButtonClass}
                                type="button"
                                onClick={() => void removeMember(member)}
                              >
                                Keluarkan
                              </button>
                            ) : (
                              <span className="text-[11px] text-subtle">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={eoCardListClass}>
                  {members.map((member) => (
                    <article key={member.userId} className={eoCardClass}>
                      <div className={eoCardTitleClass}>
                        <strong>{member.user.name}</strong>
                        <span>{member.user.email}</span>
                      </div>
                      <div className={eoCardMetaClass}>
                        <StatusPill status={member.user.status} />
                        <span>Sejak {formatDate(member.createdAt)}</span>
                      </div>
                      <div className={eoCardFootClass}>
                        <div className="grid flex-1 gap-[6px] text-[11px] font-semibold text-brand-navy">
                          <span>Peran</span>
                          {isOwner && member.memberRole !== 'OWNER' ? (
                            roleSelect(member)
                          ) : (
                            <span className="text-xs font-normal text-secondary">{roleLabels[member.memberRole]}</span>
                          )}
                        </div>
                        {isOwner && member.userId !== user?.id && (
                          <button
                            className={eoDangerTextButtonClass}
                            type="button"
                            onClick={() => void removeMember(member)}
                          >
                            Keluarkan
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          {isOwner ? (
            <section className={eoPanelClass}>
              <div className={eoPanelHeadClass}>
                <div>
                  <h2 className={eoPanelTitleClass}>Undang anggota</h2>
                  <p className={eoPanelDescClass}>Tambahkan akun terdaftar ke tim organizer.</p>
                </div>
              </div>
              <form className={eoPanelBodyClass} onSubmit={addMember}>
                <div className={eoFormGridClass}>
                  <label className={eoFormLabelClass}>
                    Email akun
                    <input
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                      className={eoFormInputClass}
                    />
                  </label>
                  <label className={eoFormLabelClass}>
                    Peran
                    <select
                      value={memberRole}
                      onChange={(event) => setMemberRole(event.target.value as MemberRole)}
                      className={eoFormInputClass}
                    >
                      <option value="MANAGER">Manager</option>
                      <option value="FINANCE">Finance</option>
                      <option value="GATE">Gate officer</option>
                    </select>
                  </label>
                </div>
                <div className={eoFormFooterClass}>
                  <p className={eoFormHintClass}>
                    Peran Manager dan Finance memerlukan akun Event Organizer, sedangkan Gate Officer memerlukan akun Gate Officer.
                  </p>
                  <button className={eoButtonPrimary} type="submit" disabled={saving}>
                    {saving ? 'Menambahkan...' : 'Tambah anggota'}
                  </button>
                </div>
              </form>
            </section>
          ) : (
            <p className={eoHintClass}>Hanya owner organizer yang dapat menambah atau mengubah anggota.</p>
          )}
        </>
      )}
    </div>
  )
}
