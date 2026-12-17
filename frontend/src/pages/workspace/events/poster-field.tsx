import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { resolveAssetUrl } from '../../../api/client'
import { POSTER_ACCEPT, validatePosterFile } from './event-types'
import { wsButtonSecondary } from './shared'

type PosterFieldProps = {
  id: string
  label?: string
  existingUrl: string | null
  file: File | null
  removed: boolean
  disabled?: boolean
  onFileChange: (file: File | null) => void
  onRemove: () => void
  onError: (message: string) => void
}

export function PosterField({
  id,
  label = 'Poster event (opsional)',
  existingUrl,
  file,
  removed,
  disabled = false,
  onFileChange,
  onRemove,
  onError,
}: PosterFieldProps) {
  const [inputKey, setInputKey] = useState(0)
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ''), [file])

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const currentPreview = previewUrl || (!removed ? resolveAssetUrl(existingUrl) : null)

  const handleChange = (changeEvent: ChangeEvent<HTMLInputElement>) => {
    const nextFile = changeEvent.target.files?.[0] ?? null
    if (!nextFile) {
      onFileChange(null)
      return
    }
    const validationError = validatePosterFile(nextFile)
    if (validationError) {
      onError(validationError)
      setInputKey((key) => key + 1)
      return
    }
    onFileChange(nextFile)
  }

  const handleRemove = () => {
    onRemove()
    setInputKey((key) => key + 1)
  }

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-[11px] font-[650] text-brand-navy">{label}</label>
      {currentPreview ? (
        <div className="flex items-start gap-3">
          <img
            src={currentPreview}
            alt="Pratinjau poster event"
            width="120"
            height="160"
            className="h-[160px] w-[120px] flex-none rounded-[8px] border border-[#dce4ee] bg-[#eef2f6] object-cover"
          />
          <button
            type="button"
            className={`${wsButtonSecondary} min-h-11`}
            onClick={handleRemove}
            disabled={disabled}
          >
            {file ? 'Hapus pilihan' : 'Hapus poster'}
          </button>
        </div>
      ) : (
        <p className="m-0 text-[11px] font-medium text-subtle">Belum ada poster untuk event ini.</p>
      )}
      <input
        key={inputKey}
        id={id}
        type="file"
        accept={POSTER_ACCEPT}
        onChange={handleChange}
        disabled={disabled}
        className="min-h-11 cursor-pointer p-2"
      />
      <small className="text-[10px] font-medium text-subtle">
        {removed && !file ? 'Poster akan dihapus setelah perubahan disimpan. ' : ''}
        Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.
      </small>
    </div>
  )
}
