import { Tokenizer } from '@huggingface/tokenizers'
import type * as ort from 'onnxruntime-web'
import cpuPath from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import gpuPath from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import { modelFiles } from './files'
import {
  calibrate,
  prefix,
  suffix,
  type Calibration,
  type Decision,
  type Progress,
  type RequestMessage,
  type ResponseMessage,
  type Result,
} from './protocol'

type Ort = typeof ort
const send = (payload: ResponseMessage) => self.postMessage(payload)
const report = (progress: Progress) => send({ progress })
type Engine = {
  api: Ort
  session: ort.InferenceSession
  runtime: Result['runtime']
  tokenizer: Tokenizer
  meta: Calibration
  cached: boolean
}
let engine: Engine | undefined

async function load(wasm: boolean): Promise<Engine> {
  const files = await modelFiles(report)
  report({ message: 'Starting ONNX Runtime' })
  const tokenizer = new Tokenizer(files.tokenizer, files.config)
  async function create(runtime: Result['runtime'], api: Ort, path: string): Promise<Engine> {
    api.env.wasm.numThreads = 1
    api.env.wasm.wasmPaths = { wasm: new URL(path, self.location.href).href }
    const session = await api.InferenceSession.create(files.graph, {
      executionProviders: [runtime.toLowerCase()],
      externalData: [{ path: 'model.onnx.data', data: files.data }],
    })
    return { api, session, runtime, tokenizer, meta: files.meta, cached: files.cached }
  }
  if (!wasm && 'gpu' in navigator) {
    try {
      if (await navigator.gpu.requestAdapter())
        return await create('WebGPU', await import('onnxruntime-web/webgpu'), gpuPath)
    } catch {
      report({ message: 'Switching to WASM' })
    }
  }
  return create('WASM', await import('onnxruntime-web/wasm'), cpuPath)
}

async function infer(
  { api, session, tokenizer, meta, runtime, cached }: Engine,
  d: Decision,
): Promise<Result> {
  const start = performance.now()
  const encode = (text: string) => tokenizer.encode(text, { add_special_tokens: false }).ids
  let state = JSON.stringify({ text: d.text }, null, 2)
  const tokens = encode(state)
  const truncated = tokens.length > meta.max_state_tokens
  if (truncated)
    state =
      tokenizer.decode(tokens.slice(0, meta.max_state_tokens), { skip_special_tokens: false }) +
      ' ...[truncated]'
  const input = encode(prefix(state))
  const past: Record<string, ort.Tensor> = {}
  const names = session.inputNames.filter((n) => n.startsWith('past_key_values.'))
  for (const n of names) past[n] = new api.Tensor('float32', new Float32Array(0), [1, 8, 0, 128])
  function feeds(ids: number[], total: number) {
    return {
      ...past,
      input_ids: new api.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      attention_mask: new api.Tensor('int64', new BigInt64Array(total).fill(1n), [1, total]),
    }
  }
  report({ message: `Reading input · ${runtime}` })
  const shared = await session.run(feeds(input, input.length))
  const rows: number[][] = []
  try {
    // All candidates independently attend to the same state. Do not feed
    // one candidate's outputs into the next candidate's pass.
    for (const n of names) past[n] = shared[n.replace('past_key_values.', 'present.')]
    for (const [i, choice] of d.choices.entries()) {
      report({ message: `Scoring choice ${i + 1} of ${d.choices.length} · ${runtime}` })
      const ids = encode(suffix(d.question, choice))
      const { logits } = await session.run(feeds(ids, input.length + ids.length), ['logits'])
      rows.push(Array.from((logits.data as Float32Array).slice(-10)))
      logits.dispose()
    }
  } finally {
    for (const out of Object.values(shared)) out.dispose()
  }
  const scores = calibrate(d.choices, rows, meta)
  return { scores, runtime, ms: performance.now() - start, truncated, cached }
}

self.onmessage = async ({ data: { decision, wasm } }: MessageEvent<RequestMessage>) => {
  try {
    engine ??= await load(wasm)
    let result: Result
    try {
      result = await infer(engine, decision)
    } catch (error) {
      if (engine.runtime === 'WASM') throw error
      await engine.session.release().catch(() => {})
      report({ message: 'Retrying on WASM' })
      engine = await load(true)
      result = await infer(engine, decision)
    }
    send({ result })
  } catch (error) {
    send({
      error: error instanceof Error ? error.message.slice(0, 220) : 'Could not start inference.',
    })
  }
}
