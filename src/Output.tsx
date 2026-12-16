import { useState, type ReactNode } from 'react'
import {
  Activity,
  Ban,
  Braces,
  Check,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CodeXml,
  Cpu,
  Download,
  Info,
  LoaderCircle,
  Share2,
  SlidersHorizontal,
  Timer,
  Trophy,
} from 'lucide-react'
import { Diagram } from './Artwork'
import { decide, total, type Thresholds, type Result } from './model/protocol'
import { levels, percent, type State } from './playground'
import type { useModel } from './useModel'

type Model = ReturnType<typeof useModel>
export type Panel = 'share' | 'python' | 'json'

function Help({ children }: { children: ReactNode }) {
  return (
    <span className="help">
      <button type="button" aria-label={String(children)}>
        <Info size={14} />
      </button>
      <span role="tooltip">{children}</span>
    </span>
  )
}

function Threshold({
  name,
  hint,
  value,
  onChange,
}: {
  name: string
  hint: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <div className="threshold">
      <div className="flex items-center gap-1.5">
        <span>{name}</span>
        <Help>{hint}</Help>
        <span className="mono ml-auto">{percent(value)}</span>
      </div>
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={Math.round(value * 100)}
        aria-label={name}
        aria-valuetext={percent(value)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        style={{
          background: `linear-gradient(to right, var(--green) ${percent(value)}, var(--track) ${percent(value)})`,
        }}
      />
    </div>
  )
}

function Scores({ result, thresholds }: { result: Result; thresholds: Thresholds }) {
  const { best, reason, decision, maxFit } = decide(result.scores, thresholds)
  const none = reason === 'none'
  const Icon = none ? Ban : decision ? CircleCheck : CircleHelp
  return (
    <div className="scores">
      <div className={'verdict ' + (!decision ? 'abstain' : '')} role="status">
        <Icon size={24} />
        <div className="min-w-0">
          <span className="micro">
            {none
              ? 'No choice reached the fit threshold'
              : decision
                ? 'Decision'
                : 'Below minimum confidence'}
          </span>
          <h3>{decision ?? (none ? 'None of the above' : 'Low confidence')}</h3>
        </div>
        <div className="ml-auto shrink-0 text-right">
          <span className="micro">{none ? 'Best fit' : 'Confidence'}</span>
          <strong className="mono">{percent(none ? maxFit : best.probability, 1)}</strong>
        </div>
      </div>
      <div className="scores-grid score-title">
        <span>Choice</span>
        <span className="flex items-center gap-1">
          Probability{' '}
          <Help>
            Relative chance among these choices. All probabilities add up to 100% before rounding.
          </Help>
        </span>
        <span className="flex items-center justify-end gap-1">
          Fit{' '}
          <Help>
            How well this choice fits on its own. All choices can score low or high together.
          </Help>
        </span>
      </div>
      {result.scores.map((s) => (
        <div
          key={s.choice}
          className={'scores-grid score-row ' + (s === best && decision ? 'winner' : '')}
        >
          <span>{s.choice}</span>
          <div className="flex items-center gap-2">
            <div className="track flex-1">
              <div className="bar" style={{ width: percent(s.probability, 5) }} />
            </div>
            <span className="mono">{percent(s.probability, 1)}</span>
          </div>
          <span className="mono text-right">{percent(s.fit, 1)}</span>
        </div>
      ))}
      {result.truncated && <p className="notice">Input shortened to 2,048 state tokens.</p>}
      {!result.cached && (
        <p className="notice">
          Browser storage was unavailable. Reloading may download weights again.
        </p>
      )}
    </div>
  )
}

function Pending({ model: m, playing }: { model: Model; playing: boolean }) {
  const p = m.progress
  if (m.error)
    return (
      <div role="alert" className="empty">
        <CircleAlert size={32} />
        <h3>Couldn’t run the model</h3>
        <p>{m.error}</p>
        <p>
          Check your connection and free memory, then retry.{' '}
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
        </p>
      </div>
    )
  if (p)
    return (
      <div className="empty" role="status">
        {p.loaded !== undefined ? (
          <Download size={30} />
        ) : (
          <LoaderCircle className="animate-spin" size={30} />
        )}
        <h3>{p.message}</h3>
        {p.loaded !== undefined && (
          <>
            <progress value={p.loaded} max={total} />
            <p className="mono">
              {Math.round(p.loaded / 1e6)} / {Math.round(total / 1e6)} MB ·{' '}
              {percent(p.loaded / total)}
            </p>
          </>
        )}
        <button className="secondary mt-4" onClick={m.stop}>
          Cancel
        </button>
      </div>
    )
  return (
    <div className="empty">
      <div className="diagram-box">
        <Diagram />
      </div>
      <h3>{playing ? 'Think you can trick it?' : 'Ready to decide'}</h3>
      <p>
        {playing ? (
          'Add a distraction, then run the challenge.'
        ) : (
          <>Run a decision to see probabilities and fit scores.</>
        )}
      </p>
      {!m.ready && (
        <div className="download-note">
          <Download size={14} />
          {m.cached ? 'Model cached on this device' : 'First run downloads 523 MB · Cached locally'}
        </div>
      )}
    </div>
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

export function Output({
  state,
  limits,
  update,
  model: m,
  open,
}: {
  state: State
  limits: Thresholds
  update: (x: Thresholds) => void
  model: Model
  open: (x: Panel) => void
}) {
  const level = state.kind === 'challenge' ? levels[state.level] : null
  const best = m.result && decide(m.result.scores, limits).best
  const won = level && best && best.choice !== level.correct && best.probability >= level.goal
  return (
    <section className="card output" aria-labelledby="out-title" id="output">
      <div className="card-head">
        <h2 id="out-title">
          <Activity size={19} />
          Output
        </h2>
        <div className="flex gap-2">
          <button className="secondary" onClick={() => open('python')}>
            <CodeXml size={16} />
            Python
          </button>
          <button className="secondary" onClick={() => open('share')}>
            <Share2 size={15} />
            Share
          </button>
        </div>
      </div>
      <div className="output-body">
        {m.result ? (
          <Scores result={m.result} thresholds={limits} />
        ) : (
          <Pending model={m} playing={!!level} />
        )}
      </div>
      {level ? (
        <div className="challenge-result">
          <h3>
            <Trophy size={18} />
            {!best
              ? 'Your target'
              : won
                ? 'You fooled the model!'
                : best.choice === level.correct
                  ? 'The model got it right'
                  : 'Close! Confidence is too low'}
          </h3>
          <p>
            Get any choice except <strong>{level.correct}</strong> at {percent(level.goal)}{' '}
            confidence or higher.
          </p>
          {best && (
            <button className="secondary mt-3" onClick={() => open('share')}>
              <Share2 size={15} />
              Share result
            </button>
          )}
        </div>
      ) : (
        <div className="thresholds">
          <h3>
            <SlidersHorizontal size={16} />
            Thresholds
          </h3>
          <div className="slider-pair">
            <Threshold
              name="Min. confidence"
              hint="If the top probability falls below this value, return low confidence."
              value={limits.confidence}
              onChange={(confidence) => update({ ...limits, confidence })}
            />
            <Threshold
              name="Rejection threshold"
              hint="Return none of the above if every fit score falls below this value. This check comes first."
              value={limits.rejection}
              onChange={(rejection) => update({ ...limits, rejection })}
            />
          </div>
        </div>
      )}
      <div className="stats">
        <span>
          <Cpu size={15} />
          {m.result?.runtime ?? 'ONNX Web'}
        </span>
        <span>0.4B</span>
        <span>
          <Timer size={15} />
          {m.result ? Math.round(m.result.ms) + ' ms' : '— ms'}
        </span>
        <button className="ml-auto" disabled={!m.result} onClick={() => open('json')}>
          <Braces size={15} />
          Raw JSON
        </button>
      </div>
    </section>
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
