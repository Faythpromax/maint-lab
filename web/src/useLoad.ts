import { useEffect, useState } from 'react'
import { ApiError } from './api'

// Tải một lần khi vào màn và khi reload(); hết phiên thì gọi onExpire, không tính là lỗi của màn
export function useLoad<T>(load: () => Promise<T>, onExpire: () => void) {
  const [state, setState] = useState<{ data?: T; error?: unknown }>({})
  const [round, setRound] = useState(0)

  useEffect(() => {
    let live = true
    load().then(
      (data) => { if (live) setState({ data }) },
      (error) => {
        if (!live) return
        if (error instanceof ApiError && error.kind === 'session') onExpire()
        else setState({ error })
      },
    )
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round])

  return {
    ...state,
    reload: () => { setState({}); setRound((r) => r + 1) },
    update: (change: (data: T) => T) => setState((s) => (s.data === undefined ? s : { data: change(s.data) })),
  }
}
