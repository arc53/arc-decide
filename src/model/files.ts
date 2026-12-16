import { cacheName, files, url, type Progress } from './protocol'

// A single 511 MB Response can exceed a browser's per-entry limit. The last
// chunk acts as the completion marker. Missing chunks force a fresh download.
const chunk = 8 * 1024 * 1024
const part = (key: string, i: number) => key + '?chunk=' + i

export async function isCached() {
  try {
    const cache = await caches.open(cacheName)
    return (await cache.keys()).some(
      (r) =>
        r.url === part(url + 'model.onnx.data', Math.floor((files['model.onnx.data'] - 1) / chunk)),
    )
  } catch {
    return false
  }
}

async function restore(cache: Cache, key: string, bytes: Uint8Array) {
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    const res = await cache.match(part(key, offset / chunk))
    if (!res) return false
    const buffer = await res.arrayBuffer()
    if (buffer.byteLength !== Math.min(chunk, bytes.length - offset)) return false
    bytes.set(new Uint8Array(buffer), offset)
  }
  return true
}

export async function modelFiles(report: (p: Progress) => void) {
  let loaded = 0
  let cache: Cache | undefined
  try {
    cache = await caches.open(cacheName)
  } catch {
    /* Private mode or blocked storage. */
  }
  async function get(name: keyof typeof files) {
    const key = url + name
    const bytes = new Uint8Array(files[name])
    if (cache && (await restore(cache, key, bytes).catch(() => false))) {
      loaded += bytes.length
      report({ message: 'Reading local cache', loaded })
      return bytes
    }
    const response = await fetch(key, { credentials: 'omit', cache: 'no-store' })
    if (!response.ok || !response.body)
      throw new Error(`Could not load ${name} from Hugging Face (HTTP ${response.status}).`)
    const reader = response.body.getReader()
    let offset = 0
    let stored = 0
    let last = -Infinity
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      bytes.set(value, offset)
      offset += value.length
      loaded += value.length
      if (performance.now() - last > 80 || offset === bytes.length) {
        report({ message: 'Downloading model', loaded })
        last = performance.now()
      }
      while (cache && stored < offset && (offset - stored >= chunk || offset === bytes.length)) {
        try {
          await cache.put(
            part(key, stored / chunk),
            new Response(bytes.subarray(stored, stored + chunk)),
          )
          stored += chunk
        } catch (error) {
          console.warn('Model cache unavailable', error)
          cache = undefined
        }
      }
    }
    if (offset !== bytes.length) throw new Error('Incomplete model file. Please retry.')
    return bytes
  }
  async function json(name: keyof typeof files) {
    return JSON.parse(new TextDecoder().decode(await get(name)))
  }
  const meta = await json('arcd_serving.json')
  if (
    meta.prompt_hash !== '78cfb276f93a' ||
    meta.choice_readout !== 'branch' ||
    meta.branch_stem !== 'isolated'
  )
    throw new Error('Unexpected model configuration.')
  const config = await json('tokenizer_config.json')
  const tokenizer = await json('tokenizer.json')
  const graph = await get('model.onnx')
  const data = await get('model.onnx.data')
  return { meta, config, tokenizer, graph, data, cached: Boolean(cache) }
}
