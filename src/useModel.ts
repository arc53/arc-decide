import { useEffect, useRef, useState } from 'react'
import { isCached } from './model/files'
import type { Decision, Progress, RequestMessage, ResponseMessage, Result } from './model/protocol'

export function useModel() {
  const worker = useRef<Worker | null>(null)
  const [progress, setProgress] = useState<Progress>()
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result>()
  const [cached, setCached] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    isCached().then(setCached)
    return () => worker.current?.terminate()
  }, [])

  function clear() {
    setError('')
    setResult(undefined)
  }
  function stop() {
    worker.current?.terminate()
    worker.current = null
    setProgress(undefined)
    setReady(false)
  }
  function run(decision: Decision) {
    clear()
    setProgress({
      message: ready
        ? 'Reading input'
        : cached
          ? 'Reading local cache'
          : 'Connecting to Hugging Face',
    })
    function fail(message: string) {
      stop()
      setError(message)
    }
    try {
      if (!worker.current) {
        const w = new Worker(new URL('./model/worker.ts', import.meta.url), { type: 'module' })
        worker.current = w
        w.onerror = () =>
          fail('The model worker stopped. Check available memory or try another browser.')
        w.onmessage = ({ data }: MessageEvent<ResponseMessage>) => {
          if (worker.current !== w) return
          if ('progress' in data) setProgress(data.progress)
          else if ('error' in data) fail(data.error)
          else {
            setProgress(undefined)
            setReady(true)
            setCached(data.result.cached)
            setResult(data.result)
          }
        }
      }
      worker.current.postMessage({
        decision,
        wasm: new URLSearchParams(location.search).get('runtime') === 'wasm',
      } satisfies RequestMessage)
    } catch {
      fail('This browser could not start a web worker.')
    }
  }
  return { result, progress, error, cached, ready, run, stop, clear }
}
