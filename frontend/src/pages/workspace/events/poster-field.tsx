import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { resolveAssetUrl } from '../../../api/client'
import { POSTER_ACCEPT, validatePosterFile } from './event-types'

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
    <div className="events-poster-field">
      <label htmlFor={id}>{label}</label>
      {currentPreview ? (
        <div className="events-poster-preview">
          <img src={currentPreview} alt="Pratinjau poster event" width="120" height="160" />
          <button
            type="button"
            className="workspace-button workspace-button-secondary events-poster-remove"
            onClick={handleRemove}
            disabled={disabled}
          >
            {file ? 'Hapus pilihan' : 'Hapus poster'}
          </button>
        </div>
      ) : (
        <p className="events-poster-empty">Belum ada poster untuk event ini.</p>
      )}
      <input
        key={inputKey}
        id={id}
        type="file"
        accept={POSTER_ACCEPT}
        onChange={handleChange}
        disabled={disabled}
      />
      <small>
        {removed && !file ? 'Poster akan dihapus setelah perubahan disimpan. ' : ''}
        Format JPG, PNG, atau WebP. Ukuran maksimal 2 MB.
      </small>
    </div>
  )
}
