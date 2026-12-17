import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { getErrorMessage } from '../../api/client'
import { StatusPill } from '../../components/workspace-ui'
import { useAuth } from '../../features/auth/auth-hook'
import { hasPermission } from '../../features/auth/auth-session'
import type { BankAccount } from '../../features/workspace/types'
import { useApiQuery } from '../../features/workspace/use-api-query'
import { deleteData, formatDate, patchData, postData } from '../../features/workspace/workspace-api'
import { wsButtonPrimary, wsButtonSecondary } from './events/shared'

const emptyForm = {
  bankCode: '',
  bankName: '',
  accountNumber: '',
  accountHolderName: '',
  isPrimary: false,
}

const pageClass = 'grid gap-[22px] [@media(max-width:680px)]:gap-[15px]'
const headingClass =
  'flex scroll-mt-[130px] items-center justify-between gap-6 [@media(max-width:760px)]:flex-col [@media(max-width:760px)]:items-stretch [@media(max-width:760px)]:gap-[14px] [@media(max-width:680px)]:block'
const headingTitleClass =
  'mt-[6px] mb-[6px] text-[clamp(22px,2.5vw,28px)] font-semibold tracking-[-0.02em] text-brand-navy'
const headingTextClass = 'm-0 text-[13px] leading-[1.5] font-normal text-subtle'
const panelClass =
  'min-w-0 scroll-mt-[126px] overflow-hidden rounded-[8px] border border-line bg-white p-0 shadow-[0_1px_3px_rgba(0,0,0,0.03)]'
const toolbarClass =
  'flex flex-wrap items-center justify-between gap-3 px-5 py-4 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-[14px]'
const toolbarTitleClass = 'm-0 text-sm font-semibold text-brand-navy'
const toolbarSubClass = 'm-0 mt-0.5 text-xs text-subtle'
const panelAlertErrorClass =
  'mx-5 mt-0 mb-[14px] rounded-[6px] border border-[#f1caca] bg-[#fff3f3] px-[14px] py-3 text-xs text-[#9c3438] [@media(max-width:760px)]:mx-4'
const panelAlertSuccessClass =
  'mx-5 mt-0 mb-[14px] rounded-[6px] border border-[#cce5d4] bg-[#f2fbf5] px-[14px] py-3 text-xs text-[#1f6b3a] [@media(max-width:760px)]:mx-4'
const errorRowClass = 'flex flex-wrap items-center justify-between gap-[10px]'
const panelMessageClass =
  'm-0 flex items-center gap-2 bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const skeletonSpinnerClass = 'h-4 w-4 flex-none animate-spin text-brand-deep'
const skeletonBlockClass = 'animate-pulse rounded-[6px] bg-[#eef2f6]'
const skeletonTableWrapClass = 'w-full overflow-hidden [@media(max-width:760px)]:hidden'
const skeletonCardWrapClass = 'hidden gap-3 px-4 pb-4 [@media(max-width:760px)]:grid'
const skeletonCardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const emptyClass =
  'grid justify-items-center gap-2 px-5 py-12 text-center [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:py-9 [&_h2]:m-0 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-brand-navy [&_p]:m-0 [&_p]:max-w-[420px] [&_p]:text-xs [&_p]:leading-[1.55] [&_p]:text-subtle'
const tableWrapClass = 'w-full overflow-x-auto [@media(max-width:760px)]:hidden'
const tableClass =
  'w-full border-collapse text-left text-xs [&_th]:border-t [&_th]:border-b [&_th]:border-line-light [&_th]:bg-[#f8fafc] [&_th]:px-[14px] [&_th]:py-[11px] [&_th]:text-left [&_th]:text-[10px] [&_th]:font-[750] [&_th]:tracking-[0.02em] [&_th]:uppercase [&_th]:whitespace-nowrap [&_th]:text-subtle [&_th:first-child]:pl-5 [&_th:last-child]:pr-5 [&_td]:border-b [&_td]:border-[#edf1f5] [&_td]:px-[14px] [&_td]:py-3 [&_td]:align-middle [&_td]:text-secondary [&_td:first-child]:pl-5 [&_td:last-child]:pr-5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover_td]:bg-[#fbfdff]'
const cellStrongClass = 'block text-xs font-semibold text-brand-navy'
const cellSubClass = 'mt-[3px] block text-[10px] text-subtle'
const rowActionsClass = 'flex flex-wrap items-center justify-start gap-3'
const dangerTextButtonClass =
  'cursor-pointer border-0 bg-transparent px-0 py-1.5 text-xs font-semibold text-[#a63d42] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-not-allowed disabled:opacity-55'
const cardListClass =
  'hidden [@media(max-width:760px)]:grid [@media(max-width:760px)]:gap-3 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const cardClass = 'grid gap-[10px] rounded-[10px] border border-line-light bg-white p-[14px]'
const cardTitleClass =
  'grid min-w-0 flex-1 gap-[2px] [&_strong]:text-xs [&_strong]:font-semibold [&_strong]:text-brand-navy [&_strong]:[overflow-wrap:anywhere] [&_span]:text-[11px] [&_span]:text-subtle'
const cardMetaClass = 'flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-secondary'
const cardFootClass = 'flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-[10px] text-[11px] text-secondary'
const hintClass =
  'border-t border-line-light bg-[#f8fafc] px-5 py-3 text-xs leading-[1.5] text-subtle [@media(max-width:760px)]:px-4'
const formBodyClass = 'px-5 pb-5 [@media(max-width:760px)]:px-4 [@media(max-width:760px)]:pb-4'
const formGridClass =
  'grid grid-cols-2 gap-[14px] [@media(max-width:680px)]:grid-cols-1'
const formLabelClass = 'grid gap-[6px] text-xs font-semibold text-brand-navy'
const formInputClass =
  'min-h-11 w-full rounded-[8px] border border-[#d6e0ec] bg-white px-3 text-xs text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)]'
const checkboxRowClass = 'flex min-h-11 cursor-pointer items-center gap-2 text-xs font-medium text-ink'
const formFooterClass =
  'mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-light pt-4'

export function BankAccountsPage() {
  const { user } = useAuth()
  const { data, loading, error, reload } = useApiQuery<BankAccount[]>('/manage/organizer/bank-accounts')
  const [form, setForm] = useState(emptyForm)
  const [showForm, setShowForm] = useState(false)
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
      setShowForm(false)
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
    <div className={pageClass}>
      <div className={headingClass}>
        <div>
          <h1 className={headingTitleClass}>Rekening Bank</h1>
          <p className={headingTextClass}>
            Pencairan hanya dapat diajukan ke rekening utama yang sudah diverifikasi admin.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            className={showForm ? wsButtonSecondary : wsButtonPrimary}
            onClick={() => setShowForm((prev) => !prev)}
          >
            {showForm ? 'Tutup form' : '+ Tambah rekening'}
          </button>
        )}
      </div>

      {canManage && showForm && (
        <section className={panelClass}>
          <div className={toolbarClass}>
            <div>
              <h2 className={toolbarTitleClass}>Tambah rekening baru</h2>
              <p className={toolbarSubClass}>
                Rekening baru akan diverifikasi admin sebelum dapat digunakan untuk pencairan dana.
              </p>
            </div>
          </div>
          <form className={formBodyClass} onSubmit={createAccount}>
            <div className={formGridClass}>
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
                  placeholder="1234567890"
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
                  placeholder="Sesuai buku tabungan"
                  required
                  className={formInputClass}
                />
              </label>
            </div>
            <div className={formFooterClass}>
              <label className={checkboxRowClass}>
                <input
                  type="checkbox"
                  checked={form.isPrimary}
                  onChange={(event) => setForm({ ...form, isPrimary: event.target.checked })}
                  className="h-4 w-4 accent-[var(--brand-deep)]"
                />
                Jadikan rekening utama
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={wsButtonSecondary}
                  onClick={() => {
                    setShowForm(false)
                    setForm(emptyForm)
                  }}
                >
                  Batal
                </button>
                <button className={wsButtonPrimary} type="submit" disabled={saving}>
                  {saving ? 'Menyimpan...' : 'Simpan rekening'}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      <section className={panelClass}>
        <div className={toolbarClass}>
          <div>
            <h2 className={toolbarTitleClass}>Daftar rekening organizer</h2>
            <p className={toolbarSubClass}>
              {loading ? 'Memuat daftar rekening...' : `${accounts.length} rekening terdaftar`}
            </p>
          </div>
        </div>

        {(error || actionError) && (
          <div className={panelAlertErrorClass} role="alert">
            <div className={errorRowClass}>
              <span>{actionError || error}</span>
              {error && (
                <button type="button" className={wsButtonSecondary} onClick={reload}>
                  Coba lagi
                </button>
              )}
            </div>
          </div>
        )}

        {notice && (
          <div className={panelAlertSuccessClass} role="status">
            {notice}
          </div>
        )}

        {loading ? (
          <>
            <p className={panelMessageClass}>
              <svg className={skeletonSpinnerClass} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
                <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
              Memuat data rekening...
            </p>
            <div className={skeletonTableWrapClass} aria-hidden="true">
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Bank</th>
                    <th>Nomor Rekening</th>
                    <th>Pemilik</th>
                    <th>Status</th>
                    <th>Utama</th>
                    <th className="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {[0, 1, 2].map((row) => (
                    <tr key={row}>
                      <td><div className={`${skeletonBlockClass} h-4 w-32`} /></td>
                      <td><div className={`${skeletonBlockClass} h-4 w-28`} /></td>
                      <td><div className={`${skeletonBlockClass} h-4 w-36`} /></td>
                      <td><div className={`${skeletonBlockClass} h-5 w-20`} /></td>
                      <td><div className={`${skeletonBlockClass} h-4 w-10`} /></td>
                      <td className="text-right"><div className={`${skeletonBlockClass} ml-auto h-8 w-24`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className={skeletonCardWrapClass} aria-hidden="true">
              {[0, 1].map((card) => (
                <div key={card} className={skeletonCardClass}>
                  <div className={`${skeletonBlockClass} h-4 w-40`} />
                  <div className={`${skeletonBlockClass} h-3 w-32`} />
                  <div className={`${skeletonBlockClass} h-3 w-24`} />
                </div>
              ))}
            </div>
          </>
        ) : accounts.length === 0 ? (
          <div className={emptyClass}>
            <h2>Belum ada rekening</h2>
            <p>Tambahkan rekening utama agar pencairan dana hasil penjualan tiket dapat diajukan.</p>
            {canManage && !showForm && (
              <button type="button" className={`${wsButtonPrimary} mt-2`} onClick={() => setShowForm(true)}>
                + Tambah rekening
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={tableWrapClass}>
              <table className={tableClass}>
                <thead>
                  <tr>
                    <th>Bank</th>
                    <th>Nomor Rekening</th>
                    <th>Pemilik</th>
                    <th>Status</th>
                    <th>Utama</th>
                    {(canManage || canDelete) && <th>Aksi</th>}
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => (
                    <tr key={account.id}>
                      <td>
                        <span className={cellStrongClass}>{account.bankName}</span>
                        <span className={cellSubClass}>{account.bankCode}</span>
                      </td>
                      <td>
                        <span className="font-mono text-xs font-medium text-ink">{account.accountNumber}</span>
                      </td>
                      <td>{account.accountHolderName}</td>
                      <td>
                        <StatusPill status={account.status} />
                        {account.verifiedAt && <span className={cellSubClass}>{formatDate(account.verifiedAt)}</span>}
                      </td>
                      <td>{account.isPrimary ? 'Ya' : '—'}</td>
                      {(canManage || canDelete) && (
                        <td>
                          <div className={rowActionsClass}>
                            {canManage && !account.isPrimary && (
                              <button
                                className={`${wsButtonSecondary} min-h-[34px] text-[11px]`}
                                type="button"
                                onClick={() => void setPrimary(account)}
                              >
                                Jadikan utama
                              </button>
                            )}
                            {canDelete && (
                              <button
                                className={dangerTextButtonClass}
                                type="button"
                                onClick={() => void removeAccount(account)}
                              >
                                Hapus
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className={cardListClass}>
              {accounts.map((account) => (
                <article key={account.id} className={cardClass}>
                  <div className="flex items-start justify-between gap-3">
                    <div className={cardTitleClass}>
                      <strong>{account.bankName}</strong>
                      <span>
                        {account.bankCode} · {account.accountNumber}
                      </span>
                    </div>
                    <StatusPill status={account.status} />
                  </div>
                  <div className={cardMetaClass}>
                    <span>Pemilik: {account.accountHolderName}</span>
                    {account.isPrimary && <span>· Rekening utama</span>}
                  </div>
                  {(canManage && !account.isPrimary) || canDelete ? (
                    <div className={cardFootClass}>
                      {canManage && !account.isPrimary && (
                        <button
                          className={`${wsButtonSecondary} min-h-11 flex-1 text-xs`}
                          type="button"
                          onClick={() => void setPrimary(account)}
                        >
                          Jadikan utama
                        </button>
                      )}
                      {canDelete && (
                        <button
                          className={`${dangerTextButtonClass} min-h-11`}
                          type="button"
                          onClick={() => void removeAccount(account)}
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </>
        )}

        <div className={hintClass}>
          Mengubah data rekening akan mengulang verifikasi admin dan melepas status utama.
        </div>
      </section>
    </div>
  )
}
