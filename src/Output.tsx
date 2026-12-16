import { useState, useRef, type ReactNode } from 'react'
import { Check, Info, Plus, X, ArrowRight, LoaderCircle, Link2, Braces } from 'lucide-react'
import { decide, total, type Thresholds, type Result } from './model/protocol'
import { levels, letter, task, percent, type State } from './playground'
import type { useModel } from './useModel'

type Model = ReturnType<typeof useModel>
export type Panel = 'share' | 'python' | 'json'

function Help({ children }: { children: ReactNode }) {
  return (
    <span className="help">
      <button type="button" aria-label={String(children)}>
        <Info size={13} />
      </button>
      <span role="tooltip">{children}</span>
    </span>
  )
}

export function asJson(result: Result, thresholds: Thresholds) {
  const { best, reason, decision } = decide(result.scores, thresholds)
  return JSON.stringify(
    {
      decision,
      reason,
      choice: best.choice,
      confidence: best.probability,
      probabilities: Object.fromEntries(result.scores.map((s) => [s.choice, s.probability])),
      fits: Object.fromEntries(result.scores.map((s) => [s.choice, s.fit])),
      thresholds,
      latency_ms: result.ms,
      runtime: result.runtime,
      truncated: result.truncated,
    },
    null,
    2,
  )
}

export function Copy({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState('')
  return (
    <button
      className="primary"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          setStatus('Copied')
        } catch {
          setStatus('Select and copy the text above')
        }
        setTimeout(() => setStatus(''), 2400)
      }}
    >
      {status === 'Copied' && <Check size={17} />}
      {status || label}
    </button>
  )
}

type Display = { state: State; model: Model; limits: Thresholds }

function Measure({ value, limit, fit = false }: { value?: number; limit?: number; fit?: boolean }) {
  return (
    <div className={'measure ' + (fit ? 'fit' : 'probability')}>
      <div className="plot" aria-hidden="true">
        {value !== undefined && <div className="bar" style={{ width: percent(value, 5) }} />}
        {limit !== undefined && <div className="cut" style={{ left: percent(limit) }} />}
      </div>
      <span className="sr-only">{fit ? 'Fit' : 'Probability'} </span>
      <span className="mono number">{value === undefined ? '—' : percent(value, 1)}</span>
    </div>
  )
}

function Threshold({
  value,
  name,
  hint,
  onChange,
}: {
  value: number
  name: string
  hint: string
  onChange: (v: number) => void
}) {
  return (
    <div className="threshold">
      <div className="rail">
        <div
          className="track"
          style={{
            background:
              'linear-gradient(to right, var(--green) ' +
              percent(value) +
              ', var(--edge) ' +
              percent(value) +
              ')',
          }}
        />
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={Math.round(value * 100)}
          aria-label={name}
          aria-valuetext={percent(value)}
          onChange={(e) => onChange(Number(e.target.value) / 100)}
        />
      </div>
      <span className="mono number">{percent(value)}</span>
      <div className="threshold-name">
        {name} <Help>{hint}</Help>
      </div>
    </div>
  )
}

export function ChoiceTable({
  state,
  model: m,
  limits,
  edit,
  update,
  focus,
}: Display & {
  edit: (choices: string[]) => void
  update: (v: Thresholds) => void
  focus: (i: number) => void
}) {
  const last = useRef<HTMLInputElement>(null)
  const { choices } = task(state)
  const game = state.kind === 'challenge'
  const result = m.result
  const winner = result && decide(result.scores, limits).decision
  return (
    <section className={'matrix' + (result ? ' populated' : '')} aria-label="Choices and scores">
      <div className="grid-row columns">
        <h2>{game ? 'Fixed choices' : 'Choices'}</h2>
        <h2>
          <span>
            <span className="full-name">Probability</span>
            <abbr className="short-name" title="Probability">
              Prob.
            </abbr>
          </span>{' '}
          <Help>
            Each choice competes with the others. Probabilities add up to 100% before rounding.
          </Help>
        </h2>
        <h2>
          <span>
            <span className="expanded">Independent fit</span>
            <span className="abbreviated">Fit</span>
          </span>{' '}
          <Help>
            Each choice is scored independently. Every choice can be a poor fit, even when one has a
            high probability.
          </Help>
        </h2>
      </div>
      {choices.map((choice, i) => {
        const s = result?.scores[i]
        const key = letter(i)
        return (
          <div
            key={i}
            className={'grid-row choice-row' + (s?.choice && winner === s.choice ? ' winner' : '')}
            onMouseEnter={() => focus(i)}
            onMouseLeave={() => focus(-1)}
            onFocus={() => focus(i)}
            onBlur={() => focus(-1)}
          >
            <div className="choice">
              <span className="mono letter">{key}</span>
              {game ? (
                <span>{choice}</span>
              ) : (
                <>
                  <input
                    type="text"
                    aria-label={'Choice ' + key}
                    ref={i === choices.length - 1 ? last : null}
                    value={choice}
                    disabled={!!m.progress}
                    maxLength={120}
                    placeholder="Enter choice"
                    title={choice}
                    onChange={(e) => edit(choices.map((c, j) => (i === j ? e.target.value : c)))}
                  />
                  <button
                    type="button"
                    aria-label={'Remove choice ' + key}
                    disabled={!!m.progress || choices.length <= 2}
                    onClick={() => {
                      focus(-1)
                      edit(choices.filter((_, j) => i !== j))
                    }}
                  >
                    <X size={15} />
                  </button>
                </>
              )}
            </div>
            <Measure value={s?.probability} limit={limits.confidence} />
            <Measure value={s?.fit} limit={game ? undefined : limits.rejection} fit />
          </div>
        )
      })}
      {game ? (
        <p className="goal">
          Target confidence <strong className="mono">{percent(limits.confidence)}</strong>
        </p>
      ) : (
        <div className="grid-row controls">
          <button
            type="button"
            className="add"
            disabled={!!m.progress || choices.length >= 16}
            onClick={() => {
              edit([...choices, ''])
              requestAnimationFrame(() => last.current?.focus())
            }}
          >
            <Plus size={16} /> Add choice
          </button>
          <Threshold
            name="Min. confidence"
            value={limits.confidence}
            hint="If the highest probability falls below this line, the model returns low confidence."
            onChange={(confidence) => update({ ...limits, confidence })}
          />
          <Threshold
            name="Min. fit"
            value={limits.rejection}
            hint="Rejection threshold. If no fit score reaches this line, the decision is none of the above. This check comes first."
            onChange={(rejection) => update({ ...limits, rejection })}
          />
        </div>
      )}
    </section>
  )
}

function Pending({ model: m }: { model: Model }) {
  const p = m.progress
  if (m.error)
    return (
      <div role="alert" className="notice">
        {m.error} Check your connection and free memory, then retry.{' '}
        <a
          href="?runtime=wasm"
          onClick={(e) => {
            e.preventDefault()
            const url = new URL(location.href)
            url.searchParams.set('runtime', 'wasm')
            history.replaceState(null, '', url)
            m.clear()
          }}
        >
          Use WASM
        </a>
      </div>
    )
  if (p)
    return (
      <div className="running" role="status">
        <span>
          <LoaderCircle className="animate-spin" size={16} />
          {p.message}
        </span>
        {p.loaded !== undefined && (
          <>
            <progress value={p.loaded} max={total} />
            <span className="mono">
              {Math.round(p.loaded / 1e6)} / {Math.round(total / 1e6)} MB
            </span>
          </>
        )}
      </div>
    )
  return (
    <p className="idle">
      {m.ready
        ? 'Model loaded.'
        : m.cached
          ? 'Model cached on this device.'
          : 'First run downloads 523 MB.'}{' '}
      <span className="expanded">Your input stays in this browser.</span>
      <span className="abbreviated">
        Arc-decide scores each choice in your browser without generating text.
      </span>
    </p>
  )
}

export function Output({
  state,
  model: m,
  limits,
  open,
}: Display & { open: (panel: Panel) => void }) {
  const result = m.result
  if (!result) return <Pending model={m} />
  const { best, reason, decision, maxFit } = decide(result.scores, limits)
  const level = state.kind === 'challenge' ? levels[state.level] : null
  const none = reason === 'none'
  const won = level && best.choice !== level.correct && best.probability >= level.goal
  const explanation = level
    ? won
      ? 'You fooled the model!'
      : best.choice === level.correct
        ? 'The model got it right'
        : 'Confidence is below the target'
    : none
      ? 'Best fit ' + percent(maxFit, 1) + ' is below ' + percent(limits.rejection)
      : decision
        ? percent(best.probability, 1) + ' confidence'
        : percent(best.probability, 1) + ' is below ' + percent(limits.confidence)
  return (
    <div className="scores">
      <div role="status" className={'verdict' + (decision ? '' : ' abstain')}>
        <ArrowRight size={22} />
        <div>
          <h2>{decision ?? (none ? 'None of the above' : 'Low confidence')}</h2>
          <p>{explanation}</p>
        </div>
      </div>
      <div className="output-tools">
        {level && (
          <button type="button" onClick={() => open('share')}>
            <Link2 size={15} /> Share result
          </button>
        )}
        <button type="button" onClick={() => open('json')}>
          <Braces size={15} /> Raw JSON
        </button>
      </div>
      {result.truncated && <p className="notice">Input shortened to 2,048 state tokens.</p>}
      {!result.cached && (
        <p className="notice">
          Browser storage was unavailable. Reloading may download weights again.
        </p>
      )}
    </div>
  )
}
