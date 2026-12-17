import { useEffect, useRef, useState } from 'react'
import { apiClient, getErrorMessage } from '../api/client'

const buttonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[7px] border border-line bg-white px-[12px] text-xs font-[650] text-secondary transition-colors hover:bg-[#f5f8fb] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[rgba(11,98,168,0.24)] disabled:cursor-wait disabled:opacity-55'
const imageClass =
  'mt-3 block max-h-[480px] max-w-full rounded-[6px] border border-line object-contain'
const errorClass = 'mt-2 text-xs text-[#a63d42]'

type Props = {
  endpoint: string
}

export function PayoutProofImage({ endpoint }: Props) {
  const [imageUrl, setImageUrl] = useState('')
  const [expanded, setExpanded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const imageUrlRef = useRef('')

  const toggleImage = async () => {
    if (expanded) {
      setExpanded(false)
      return
    }
    if (imageUrl) {
      setExpanded(true)
      return
    }

    setLoading(true)
    setError('')
    try {
      const response = await apiClient.get<Blob>(endpoint, { responseType: 'blob' })
      const nextImageUrl = URL.createObjectURL(response.data)
      imageUrlRef.current = nextImageUrl
      setImageUrl(nextImageUrl)
      setExpanded(true)
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current)
  }, [])

  return (
    <div>
      <button
        className={buttonClass}
        type="button"
        aria-expanded={expanded}
        disabled={loading}
        onClick={() => void toggleImage()}
      >
        {loading ? 'Memuat bukti...' : expanded ? 'Sembunyikan bukti' : 'Lihat bukti transfer'}
      </button>
      {error && <p className={errorClass} role="alert">{error}</p>}
      {expanded && imageUrl && (
        <img className={imageClass} src={imageUrl} alt="Bukti transfer pencairan" />
      )}
    </div>
  )
}
