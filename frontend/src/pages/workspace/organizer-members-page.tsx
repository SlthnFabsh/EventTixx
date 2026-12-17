import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { MemberRole, OrganizerMember } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { deleteData, formatDate, patchData, postData } from '../../features/workspace/workspace-api'

const roleLabels: Record<MemberRole, string> = {
  OWNER: 'Owner',
  MANAGER: 'Manager',
  FINANCE: 'Finance',
  GATE: 'Gate officer',
}

const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const sectionTextClass = 'm-0 text-[13px] font-normal leading-[1.5] text-subtle'
const tableWrapClass = 'w-full overflow-x-auto'
const tableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px]'
const thClass =
  'whitespace-nowrap border-b border-[#edf1f5] px-[10px] py-3 align-middle text-[10px] font-[750] text-subtle'
const tdClass = 'border-b border-[#edf1f5] px-[10px] py-3 align-middle text-secondary'
const dangerTextButtonClass =
  'cursor-pointer border-0 bg-[#a63d42] px-1 py-[7px] text-[11px] font-[750] text-white hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const formGridClass =
  'mx-0 mt-0 mb-5 grid grid-cols-3 gap-[13px] rounded-[8px] bg-[#f6f8fb] p-4 [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:p-3'
const formLabelClass = 'text-[11px] font-bold'
const formInputClass =
  'mt-[6px] min-h-[42px] w-full rounded-[6px] border border-[#dce4ee] bg-white px-[11px] py-[9px] text-xs text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'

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

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="TIM ORGANIZER"
        title="Anggota organizer"
        description="Setiap anggota memakai akun EventTixx yang sudah terdaftar."
      />

      <DataState loading={loading} error={error}>
        <section className={panelClass}>
          <div className={sectionHeadingClass}>
            <div>
              <span>DAFTAR ANGGOTA</span>
              <h2 className={sectionTitleClass}>Tim yang punya akses</h2>
            </div>
          </div>

          <div className={tableWrapClass}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Nama</th>
                  <th className={thClass}>Email</th>
                  <th className={thClass}>Status akun</th>
                  <th className={thClass}>Peran</th>
                  <th className={thClass}>Sejak</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.userId}>
                    <td className={tdClass}>{member.user.name}</td>
                    <td className={tdClass}>{member.user.email}</td>
                    <td className={tdClass}><StatusPill status={member.user.status} /></td>
                    <td className={tdClass}>
                      {isOwner && member.memberRole !== 'OWNER' ? (
                        <select
                          value={member.memberRole}
                          onChange={(event) => void changeRole(member, event.target.value as MemberRole)}
                          aria-label={`Peran ${member.user.name}`}
                        >
                          {(['MANAGER', 'FINANCE', 'GATE'] as MemberRole[]).map((role) => (
                            <option key={role} value={role}>{roleLabels[role]}</option>
                          ))}
                        </select>
                      ) : roleLabels[member.memberRole]}
                    </td>
                    <td className={tdClass}>{formatDate(member.createdAt)}</td>
                    <td className={tdClass}>
                      {isOwner && member.userId !== user?.id && (
                        <button className={dangerTextButtonClass} type="button" onClick={() => void removeMember(member)}>
                          Keluarkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {members.length === 0 && (
                  <tr><td className={tdClass} colSpan={6}>Belum ada anggota.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {isOwner ? (
          <section className={panelClass}>
            <div className={sectionHeadingClass}>
              <div>
                <span>TAMBAH AKSES</span>
                <h2 className={sectionTitleClass}>Undang anggota</h2>
                <p className={sectionTextClass}>
                  Peran Manager dan Finance memerlukan akun Event Organizer, sedangkan Gate Officer
                  memerlukan akun Gate Officer.
                </p>
              </div>
            </div>
            <form className={formGridClass} onSubmit={addMember}>
              <label className={formLabelClass}>
                Email akun
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className={formInputClass}
                />
              </label>
              <label className={formLabelClass}>
                Peran
                <select
                  value={memberRole}
                  onChange={(event) => setMemberRole(event.target.value as MemberRole)}
                  className={formInputClass}
                >
                  <option value="MANAGER">Manager</option>
                  <option value="FINANCE">Finance</option>
                  <option value="GATE">Gate officer</option>
                </select>
              </label>
              <button className={primaryButtonClass} type="submit" disabled={saving}>
                {saving ? 'Menambahkan...' : 'Tambah anggota'}
              </button>
            </form>
          </section>
        ) : (
          <p className={hintClass}>Hanya owner organizer yang dapat menambah atau mengubah anggota.</p>
        )}

        <Notice message={actionError} tone="error" />
        <Notice message={notice} />
      </DataState>
    </WorkspacePage>
  )
}
