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
        <section className="workspace-panel">
          <div className="workspace-section-heading">
            <div>
              <span className="workspace-eyebrow">DAFTAR ANGGOTA</span>
              <h2>Tim yang punya akses</h2>
            </div>
          </div>

          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr><th>Nama</th><th>Email</th><th>Status akun</th><th>Peran</th><th>Sejak</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.userId}>
                    <td>{member.user.name}</td>
                    <td>{member.user.email}</td>
                    <td><StatusPill status={member.user.status} /></td>
                    <td>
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
                    <td>{formatDate(member.createdAt)}</td>
                    <td>
                      {isOwner && member.userId !== user?.id && (
                        <button className="workspace-text-button workspace-danger-button" type="button" onClick={() => void removeMember(member)}>
                          Keluarkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {members.length === 0 && <tr><td colSpan={6}>Belum ada anggota.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        {isOwner ? (
          <section className="workspace-panel">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">TAMBAH AKSES</span>
                <h2>Undang anggota</h2>
                <p>
                  Peran Manager dan Finance memerlukan akun Event Organizer, sedangkan Gate Officer
                  memerlukan akun Gate Officer.
                </p>
              </div>
            </div>
            <form className="workspace-form-grid" onSubmit={addMember}>
              <label>
                Email akun
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </label>
              <label>
                Peran
                <select value={memberRole} onChange={(event) => setMemberRole(event.target.value as MemberRole)}>
                  <option value="MANAGER">Manager</option>
                  <option value="FINANCE">Finance</option>
                  <option value="GATE">Gate officer</option>
                </select>
              </label>
              <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>
                {saving ? 'Menambahkan...' : 'Tambah anggota'}
              </button>
            </form>
          </section>
        ) : (
          <p className="workspace-hint">Hanya owner organizer yang dapat menambah atau mengubah anggota.</p>
        )}

        <Notice message={actionError} tone="error" />
        <Notice message={notice} />
      </DataState>
    </WorkspacePage>
  )
}
