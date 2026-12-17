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

const panelClass =
  'min-w-0 scroll-mt-[126px] rounded-[8px] border border-line bg-white p-[22px] shadow-[0_1px_3px_rgba(0,0,0,0.03)] [@media(max-width:680px)]:p-4'
const sectionHeadingClass = 'mb-[18px]'
const sectionTitleClass = 'my-1 text-[17px] font-semibold tracking-[-0.01em] text-brand-navy'
const tableWrapClass = 'w-full overflow-x-auto'
const tableClass =
  'w-full border-collapse text-left text-[11px] [@media(max-width:680px)]:min-w-[650px]'
const thClass =
  'whitespace-nowrap border-b border-[#edf1f5] px-[10px] py-3 align-middle text-[10px] font-[750] text-subtle'
const tdClass = 'border-b border-[#edf1f5] px-[10px] py-3 align-middle text-secondary'
const smallClass = 'mt-1 block text-[10px] text-subtle'
const rowActionsClass = 'flex flex-wrap items-center justify-end gap-2'
const textButtonClass =
  'cursor-pointer border-0 bg-transparent px-1 py-[7px] text-[11px] font-[750] text-brand-deep hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const dangerTextButtonClass =
  'cursor-pointer border-0 bg-[#a63d42] px-1 py-[7px] text-[11px] font-[750] text-white hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const hintClass =
  'm-0 rounded-[6px] bg-[#edf5fd] px-[14px] py-3 text-xs leading-[1.5] text-[#345b7e]'
const formGridClass =
  'mx-0 mt-0 mb-5 grid grid-cols-3 gap-[13px] rounded-[8px] bg-[#f6f8fb] p-4 [@media(max-width:680px)]:grid-cols-1 [@media(max-width:680px)]:p-3'
const formLabelClass = 'text-[11px] font-bold'
const formInputClass =
  'mt-[6px] min-h-[42px] w-full rounded-[6px] border border-[#dce4ee] bg-white px-[11px] py-[9px] text-xs text-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const checkboxRowClass = 'flex min-h-[34px] items-center gap-2 self-end text-[11px] font-bold'
const primaryButtonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-[#2877a8] bg-[#2877a8] px-[14px] text-xs font-[650] text-white no-underline transition-[background-color,border-color,color] duration-150 hover:border-[#1f658f] hover:bg-[#1f658f] hover:brightness-[0.96] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'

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
        <section className={panelClass}>
          <div className={sectionHeadingClass}>
            <div>
              <span>DAFTAR REKENING</span>
              <h2 className={sectionTitleClass}>Rekening organizer</h2>
            </div>
          </div>

          <div className={tableWrapClass}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th className={thClass}>Bank</th>
                  <th className={thClass}>Nomor</th>
                  <th className={thClass}>Pemilik</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Utama</th>
                  <th className={thClass}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td className={tdClass}>
                      {account.bankName}
                      <small className={smallClass}>{account.bankCode}</small>
                    </td>
                    <td className={tdClass}>{account.accountNumber}</td>
                    <td className={tdClass}>{account.accountHolderName}</td>
                    <td className={tdClass}>
                      <StatusPill status={account.status} />
                      {account.verifiedAt && <small className={smallClass}>{formatDate(account.verifiedAt)}</small>}
                    </td>
                    <td className={tdClass}>{account.isPrimary ? 'Ya' : '—'}</td>
                    <td className={tdClass}>
                      <div className={rowActionsClass}>
                        {canManage && !account.isPrimary && (
                          <button className={textButtonClass} type="button" onClick={() => void setPrimary(account)}>
                            Jadikan utama
                          </button>
                        )}
                        {canDelete && (
                          <button className={dangerTextButtonClass} type="button" onClick={() => void removeAccount(account)}>
                            Hapus
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {accounts.length === 0 && (
                  <tr>
                    <td className={tdClass} colSpan={6}>
                      Belum ada rekening. Tambahkan rekening utama agar pencairan dapat diajukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <p className={hintClass}>
            Mengubah data rekening akan mengulang verifikasi admin dan melepas status utama.
          </p>
        </section>

        {canManage && (
          <section className={panelClass}>
            <div className={sectionHeadingClass}>
              <div>
                <span>REKENING BARU</span>
                <h2 className={sectionTitleClass}>Tambah rekening</h2>
              </div>
            </div>
            <form className={formGridClass} onSubmit={createAccount}>
              <label className={formLabelClass}>
                Kode bank
                <input
                  value={form.bankCode}
                  onChange={(event) => setForm({ ...form, bankCode: event.target.value })}
                  minLength={2}
                  maxLength={20}
                  placeholder="BCA"
                  required
                  className={formInputClass}
                />
              </label>
              <label className={formLabelClass}>
                Nama bank
                <input
                  value={form.bankName}
                  onChange={(event) => setForm({ ...form, bankName: event.target.value })}
                  minLength={2}
                  maxLength={100}
                  placeholder="Bank Central Asia"
                  required
                  className={formInputClass}
                />
              </label>
              <label className={formLabelClass}>
                Nomor rekening
                <input
                  value={form.accountNumber}
                  onChange={(event) => setForm({ ...form, accountNumber: event.target.value })}
                  inputMode="numeric"
                  pattern="[0-9]{6,32}"
                  title="Masukkan 6 sampai 32 angka."
                  required
                  className={formInputClass}
                />
              </label>
              <label className={formLabelClass}>
                Nama pemilik rekening
                <input
                  value={form.accountHolderName}
                  onChange={(event) => setForm({ ...form, accountHolderName: event.target.value })}
                  minLength={2}
                  maxLength={150}
                  required
                  className={formInputClass}
                />
              </label>
              <label className={checkboxRowClass}>
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(event) => setForm({ ...form, isPrimary: event.target.checked })}
                  className="h-4 w-4 accent-[var(--brand-deep)]"
                />
                Jadikan rekening utama
              </label>
              <button className={primaryButtonClass} type="submit" disabled={saving}>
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
