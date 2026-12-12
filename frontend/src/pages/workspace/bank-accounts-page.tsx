import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { DataState, Notice, StatusPill, WorkspaceHeading, WorkspacePage } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { BankAccount } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { deleteData, formatDate, patchData, postData } from '../../features/workspace/workspace-api'

const emptyForm = {
  bankCode: '',
  bankName: '',
  accountNumber: '',
  accountHolderName: '',
  isPrimary: false,
}

export function BankAccountsPage() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useApiQuery<BankAccount[]>('/manage/organizer/bank-accounts')
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  if (!hasPermission(user, 'bank_account.manage')) {
    return <Navigate to="/workspace" replace />
  }

  const memberRole = user?.organizer?.memberRole
  const canManage = memberRole === 'OWNER' || memberRole === 'MANAGER' || memberRole === 'FINANCE'
  const canDelete = memberRole === 'OWNER' || memberRole === 'MANAGER'
  const accounts = data ?? []

  const createAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setActionError('')
    setNotice('')
    try {
      await postData<BankAccount>('/manage/organizer/bank-accounts', {
        bankCode: form.bankCode.trim().toUpperCase(),
        bankName: form.bankName.trim(),
        accountNumber: form.accountNumber.trim(),
        accountHolderName: form.accountHolderName.trim(),
        isPrimary: form.isPrimary,
      })
      setForm(emptyForm)
      setNotice('Rekening ditambahkan dan menunggu verifikasi admin.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  const setPrimary = async (account: BankAccount) => {
    setActionError('')
    setNotice('')
    try {
      await patchData<BankAccount>(`/manage/organizer/bank-accounts/${account.id}`, { isPrimary: true })
      setNotice('Rekening utama diperbarui.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  const removeAccount = async (account: BankAccount) => {
    if (!window.confirm(`Hapus rekening ${account.bankName} ${account.accountNumber}?`)) return
    setActionError('')
    setNotice('')
    try {
      await deleteData(`/manage/organizer/bank-accounts/${account.id}`)
      setNotice('Rekening dihapus.')
      reload()
    } catch (cause) {
      setActionError(getErrorMessage(cause))
    }
  }

  return (
    <WorkspacePage>
      <WorkspaceHeading
        eyebrow="PENCAIRAN DANA"
        title="Rekening bank"
        description="Pencairan hanya dapat diajukan ke rekening utama yang sudah diverifikasi admin."
      />

      <DataState loading={loading} error={error}>
        <section className="workspace-panel">
          <div className="workspace-section-heading">
            <div>
              <span className="workspace-eyebrow">DAFTAR REKENING</span>
              <h2>Rekening organizer</h2>
            </div>
          </div>

          <div className="workspace-table-wrap">
            <table className="workspace-table">
              <thead>
                <tr>
                  <th>Bank</th>
                  <th>Nomor</th>
                  <th>Pemilik</th>
                  <th>Status</th>
                  <th>Utama</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td>{account.bankName}<small>{account.bankCode}</small></td>
                    <td>{account.accountNumber}</td>
                    <td>{account.accountHolderName}</td>
                    <td>
                      <StatusPill status={account.status} />
                      {account.verifiedAt && <small>{formatDate(account.verifiedAt)}</small>}
                    </td>
                    <td>{account.isPrimary ? 'Ya' : '—'}</td>
                    <td>
                      <div className="workspace-row-actions">
                        {canManage && !account.isPrimary && (
                          <button className="workspace-text-button" type="button" onClick={() => void setPrimary(account)}>
                            Jadikan utama
                          </button>
                        )}
                        {canDelete && (
                          <button className="workspace-text-button workspace-danger-button" type="button" onClick={() => void removeAccount(account)}>
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {accounts.length === 0 && (
                  <tr><td colSpan={6}>Belum ada rekening. Tambahkan rekening utama agar pencairan dapat diajukan.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <p className="workspace-hint">
            Mengubah data rekening akan mengulang verifikasi admin dan melepas status utama.
          </p>
        </section>

        {canManage && (
          <section className="workspace-panel">
            <div className="workspace-section-heading">
              <div>
                <span className="workspace-eyebrow">REKENING BARU</span>
                <h2>Tambah rekening</h2>
              </div>
            </div>
            <form className="workspace-form-grid" onSubmit={createAccount}>
              <label>
                Kode bank
                <input
                  value={form.bankCode}
                  onChange={(event) => setForm({ ...form, bankCode: event.target.value })}
                  minLength={2}
                  maxLength={20}
                  placeholder="BCA"
                  required
                />
              </label>
              <label>
                Nama bank
                <input
                  value={form.bankName}
                  onChange={(event) => setForm({ ...form, bankName: event.target.value })}
                  minLength={2}
                  maxLength={100}
                  placeholder="Bank Central Asia"
                  required
                />
              </label>
              <label>
                Nomor rekening
                <input
                  value={form.accountNumber}
                  onChange={(event) => setForm({ ...form, accountNumber: event.target.value })}
                  inputMode="numeric"
                  pattern="[0-9]{6,32}"
                  title="Masukkan 6 sampai 32 angka."
                  required
                />
              </label>
              <label>
                Nama pemilik rekening
                <input
                  value={form.accountHolderName}
                  onChange={(event) => setForm({ ...form, accountHolderName: event.target.value })}
                  minLength={2}
                  maxLength={150}
                  required
                />
              </label>
              <label className="workspace-checkbox-row">
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(event) => setForm({ ...form, isPrimary: event.target.checked })}
                />
                Jadikan rekening utama
              </label>
              <button className="workspace-button workspace-button-primary" type="submit" disabled={saving}>
                {saving ? 'Menyimpan...' : 'Tambah rekening'}
              </button>
            </form>
          </section>
        )}

        <Notice message={actionError} tone="error" />
        <Notice message={notice} />
      </DataState>
    </WorkspacePage>
  )
}
