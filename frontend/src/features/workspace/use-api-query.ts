import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../api/client'
import { getData } from './workspace-api'

type QueryResult<T> = {
  key: string
  data: T | null
  error: string
}

export function useApiQuery<T>(path: string | null) {
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState<QueryResult<T> | null>(null)
  const requestKey = path ? `${path}::${reloadKey}` : ''
  const settled = result?.key === requestKey

  useEffect(() => {
    if (!path) return
    let active = true
    getData<T>(path)
      .then((data) => {
        if (active) setResult({ key: requestKey, data, error: '' })
      })
      .catch((cause: unknown) => {
        if (active) setResult({ key: requestKey, data: null, error: getErrorMessage(cause) })
      })
    return () => {
      active = false
    }
  }, [path, requestKey])

  return {
    data: path && settled && result ? result.data : null,
    loading: Boolean(path) && !settled,
    error: path && settled && result ? result.error : '',
    reload: () => setReloadKey((key) => key + 1),
  }
}
