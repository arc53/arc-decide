import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { Tokenizer } from '@huggingface/tokenizers'
import { calibrate, decide, prefix, suffix, type Decision } from '../src/model/protocol'
import {
  challenge,
  defaults,
  examples,
  link,
  preset,
  python,
  readLink,
  task,
  validate,
} from '../src/playground'

describe('editor and links', () => {
  it('round-trips edits and never trusts a client-supplied result', () => {
    const edited = preset(1)
    edited.decision.text = '退款?\n+&%=#! 💚'
    edited.thresholds = { confidence: 0, rejection: 0.9 }
    for (const state of [edited, { ...challenge(1), attempt: 'A&B 🎮' }]) {
      const url = new URL(
        link({ ...state, ...{ result: 'fake' } }, 'https://example.org/arc-decide/#old'),
      )
      expect(readLink(url.hash)).toEqual(state)
      expect(url.pathname).toBe('/arc-decide/')
    }
  })
  it('rejects malformed or oversized tasks', () => {
    for (const hash of [
      '#v1=%',
      '#v1=null',
      '#v1={}',
      '#v1=' + encodeURIComponent(JSON.stringify({ ...challenge(2), attempt: 'a'.repeat(61) })),
    ]) {
      expect(readLink(hash)).toBeUndefined()
    }
    const invalid = preset(0)
    invalid.thresholds = { confidence: 1.1, rejection: 0 }
    expect(readLink(new URL(link(invalid, 'https://example.org')).hash)).toBeUndefined()
  })
  it('requires distinct, non-empty labels', () => {
    for (let i = 0; i < examples.length - 1; i++) expect(validate(preset(i))).toBe('')
    expect(validate(preset(examples.length - 1))).toBeTruthy()
    const edited = preset(0)
    edited.decision.choices = ['One', ' ONE ']
    expect(validate(edited)).toBeTruthy()
  })
  it('preserves quotes and newlines in Python literals', () => {
    const d = task(preset(0))
    d.text = 'a"\nb\\c'
    expect(python(d, defaults)).toContain('text = ' + JSON.stringify(d.text))
  })
})
describe('calibration algebra', () => {
  it('compares thresholds independently and gives rejection precedence', () => {
    const scores = [
      { choice: 'A', probability: 1 / 2, fit: 1 / 4 },
      { choice: 'B', probability: 1 / 2, fit: 1 / 4 },
    ]
    expect(decide(scores, defaults).reason).toBe('none')
    expect(decide(scores, { confidence: 1, rejection: 1 / 4 }).reason).toBe('uncertain')
    expect(decide(scores, { confidence: 1 / 2, rejection: 1 / 4 }).decision).toBe('A')
  })
  it('uses the count bucket and adjusts catch-all probability independently of fit', () => {
    const meta = {
      prompt_hash: '',
      max_state_tokens: 0,
      choice_readout: 'branch',
      branch_stem: 'isolated',
      heads: { option: { tokens: [23, 902], bias: 0 } },
      temperature: {
        choice: 1,
        choice_sigmoid: 1,
        by_question: {},
        choice_buckets: { branch: { '2': 2 } },
        choice_catchall: { branch: 1 },
      },
    }
    const row = Array(10).fill(0)
    const positive = [...row]
    positive[7] = 2
    const [a, b] = calibrate(['A', 'Other'], [positive, row], meta)
    expect(a.probability).toBe(b.probability)
    expect(a.fit).toBeGreaterThan(b.fit)
  })
})
const json = (name: string) => JSON.parse(readFileSync('.reference/' + name, 'utf-8'))
it.skipIf(!existsSync('.reference/expected.json'))(
  'matches the official tokenizer, including Unicode, on every reference pass',
  () => {
    const tokenizer = new Tokenizer(json('onnx/tokenizer.json'), json('onnx/tokenizer_config.json'))
    for (const record of json('expected.json')) {
      const { text, question, choices }: Decision = record.case
      const prompts = [
        prefix(JSON.stringify({ text }, null, 2)),
        ...choices.map((c) => suffix(question, c)),
      ]
      expect(prompts.map((p) => tokenizer.encode(p, { add_special_tokens: false }).ids)).toEqual(
        record.tokens,
      )
    }
  },
)
it('makes short stable links for unchanged examples and challenges', () => {
  for (const sample of [preset(0), preset(5), challenge(1)]) {
    const fragment = new URL(link(sample, 'https://example.org')).hash
    expect(fragment.length).toBeLessThan(30)
    expect(readLink(fragment)).toEqual(sample)
  }
})
