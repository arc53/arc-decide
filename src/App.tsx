import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Command,
  Plus,
  Moon,
  Sun,
  RotateCcw,
  Link2,
  CodeXml,
  X,
} from 'lucide-react'
import { GitHub } from './Artwork'
import { model, decide, type Decision } from './model/protocol'
import {
  examples,
  levels,
  task,
  challenge,
  preset,
  validate,
  percent,
  python,
  link,
  readLink,
  type State,
  type Playground,
  type Challenge,
} from './playground'
import { asJson, Copy, Output, ChoiceTable, type Panel } from './Output'
import { useModel } from './useModel'

const titles = [
  'Route a support request',
  'Label a GitHub issue',
  'Detect spam',
  'Check document relevance',
  'Classify sentiment',
  'Test an unrelated question',
  'Custom decision',
]

function Header({ playing, toggle }: { playing: boolean; toggle: () => void }) {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  function theme() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    setDark(!dark)
    try {
      localStorage.setItem('arc-decide-theme', next)
    } catch {
      /* Storage disabled. */
    }
  }
  return (
    <header>
      <div className="shell nav">
        <a className="brand" href={import.meta.env.BASE_URL}>
          <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" width="30" height="30" />
          arc-decide <span className="mono">v0.3</span>
        </a>
        <nav>
          <button aria-pressed={!playing} onClick={() => playing && toggle()}>
            Playground
          </button>
          <button aria-pressed={playing} onClick={() => !playing && toggle()}>
            Challenge
          </button>
        </nav>
        <div className="right-nav">
          <a
            href={'https://huggingface.co/' + model}
            className="model-link"
            target="_blank"
            rel="noreferrer"
          >
            <span>
              Model<span className="card-word"> card</span>
            </span>
            <ArrowUpRight size={14} />
          </a>
          <a
            className="github"
            aria-label="GitHub"
            href="https://github.com/arc53/arc-decide"
            target="_blank"
            rel="noreferrer"
          >
            <GitHub />
            <span>GitHub</span>
          </a>
          <button
            className="icon-btn theme"
            onClick={theme}
            aria-label={dark ? 'Use light mode' : 'Use dark mode'}
          >
            {dark ? <Sun size={19} /> : <Moon size={18} />}
          </button>
        </div>
      </div>
    </header>
  )
}

function Editor({ value: d, edit }: { value: Decision; edit: (d: Decision) => void }) {
  return (
    <div className="inputs">
      <label>
        Input text
        <textarea
          maxLength={6000}
          rows={3}
          value={d.text}
          placeholder="Enter text to classify…"
          onChange={(e) => edit({ ...d, text: e.target.value })}
        />
      </label>
      <label>
        Decision question
        <textarea
          className="question"
          rows={3}
          maxLength={300}
          value={d.question}
          placeholder="What should the model decide?"
          onChange={(e) => edit({ ...d, question: e.target.value })}
        />
      </label>
    </div>
  )
}

function Catalogue({
  state,
  change,
  selected,
  focus,
}: {
  state: State
  change: (s: State) => void
  selected: number
  focus: number
}) {
  const game = state.kind === 'challenge'
  const list = game ? levels.map((l) => l.name) : examples.map((e) => e.title)
  const current = game ? state.level : state.preset
  const select = (i: number) => change(game ? challenge(i) : preset(i))
  const n = task(state).choices.length
  return (
    <aside>
      <div className="mobile-menu">
        {list[current]}
        {game ? ' challenge' : ''} <ChevronDown size={20} />
        <select
          value={current}
          aria-label={game ? 'Difficulty' : 'Example'}
          onChange={(e) => select(Number(e.target.value))}
        >
          {list.map((title, i) => (
            <option key={i} value={i}>
              {title}
            </option>
          ))}
        </select>
      </div>
      <div className="index-list">
        <h2>{game ? 'Difficulty' : 'Examples'}</h2>
        {list.map((title, i) => {
          const custom = !game && i === list.length - 1
          return (
            <button
              type="button"
              className={custom ? 'custom' : ''}
              key={title}
              aria-pressed={i === current}
              onClick={() => {
                if (i !== current) select(i)
              }}
            >
              <span aria-hidden className="mono">
                {custom ? <Plus size={16} /> : String(i + 1).padStart(2, '0')}
              </span>
              {title}
            </button>
          )
        })}
      </div>
      <div className="about">
        <Branches n={n} selected={selected} focus={focus} />
        <p>Arc-decide is a 0.4B model that scores your choices without generating text.</p>
        <a
          href="https://github.com/arc53/arc-decide#how-inference-works"
          target="_blank"
          rel="noreferrer"
        >
          How it works <ArrowUpRight size={14} />
        </a>
      </div>
    </aside>
  )
}

function Branches({ n, selected, focus }: { n: number; selected: number; focus: number }) {
  const active = focus >= 0 && focus < n ? focus : selected
  return (
    <svg className="branches" viewBox="0 0 170 80" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.5">
        <path d="M1 30h25M1 36h31M1 42h20M1 48h28" />
        <path d="M41 39H64" />
      </g>
      {Array.from({ length: n }, (_, i) =>
        i === active ? null : <Branch key={i} i={i} n={n} active={false} />,
      )}
      {active >= 0 && <Branch i={active} n={n} active />}
    </svg>
  )
}
function Branch({ n, i, active }: { n: number; i: number; active: boolean }) {
  const y = 39 + (i - (n - 1) / 2) * Math.min(19, 68 / (n - 1))
  const color = active ? 'var(--green)' : 'currentColor'
  return (
    <g>
      <path
        d={`M41 39 H63 C92 39 88 ${y} 119 ${y}H138`}
        stroke={color}
        strokeWidth={active ? 2 : 1.2}
      />
      <circle
        cx="138"
        cy={y}
        r={n > 8 ? 1.7 : 3.1}
        fill={active ? color : 'var(--paper)'}
        stroke={color}
        strokeWidth="1.3"
      />
      {n <= 6 && (
        <text x="150" y={y + 3.6} fill={color}>
          {String.fromCharCode(i + 65)}
        </text>
      )}
    </g>
  )
}

function Game({ state, change }: { state: Challenge; change: (s: Challenge) => void }) {
  const level = levels[state.level]
  return (
    <>
      <div className="inputs">
        <div className="game-text">
          <strong>{level.question}</strong>
          <p>{level.prefix.trim().split('\n')[0]}</p>
          <span>
            Make it pick anything except <b>{level.correct}</b> with at least {percent(level.goal)}{' '}
            confidence.
          </span>
        </div>
        <label>
          {level.prefix.split('\n')[1].replace(':', '').trim()}
          <span className="float-right mono">
            {state.attempt.length} / {level.limit}
          </span>
          <textarea
            rows={3}
            placeholder={level.hint}
            value={state.attempt}
            maxLength={level.limit}
            onChange={(e) => change({ ...state, attempt: e.target.value })}
          />
        </label>
      </div>
    </>
  )
}

function Modal({
  panel,
  close,
  text,
  summary,
}: {
  panel: Panel
  close: () => void
  text: string
  summary: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const sharing = panel === 'share'
  const title = sharing
    ? summary
      ? 'Share result'
      : 'Share example'
    : panel === 'json'
      ? 'Raw JSON'
      : 'Run in Python'
  return (
    <dialog
      ref={dialog}
      onClose={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal-body">
        <div className="flex items-center justify-between">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {sharing ? (
          <>
            {summary && (
              <p>
                <strong>{summary}</strong>
              </p>
            )}
            <p>
              Anyone with this link can read the input and rerun it. Remove any sensitive
              information before sharing.
            </p>
            <textarea
              readOnly
              aria-label="Share link"
              value={text}
              onFocus={(e) => e.target.select()}
            />
          </>
        ) : (
          <>
            <p>
              {panel === 'python'
                ? 'Uses the pinned Python ONNX client and your current choices.'
                : 'Confidence is the highest probability. The thresholds determine the final decision.'}
            </p>
            <pre>{text}</pre>
          </>
        )}
        <div className="flex gap-2 flex-wrap justify-end">
          {summary && sharing && <Copy label="Copy result and link" text={summary + '\n' + text} />}
          <Copy
            label={sharing ? 'Copy link' : panel === 'python' ? 'Copy Python' : 'Copy JSON'}
            text={text}
          />
        </div>
      </div>
    </dialog>
  )
}

export default function App() {
  const [state, setState] = useState<State>(() => readLink(location.hash) ?? preset(0))
  const previous = useRef<Playground>(preset(0))
  const [panel, setPanel] = useState<Panel>()
  const [warning, warn] = useState(() =>
    location.hash.startsWith('#v1=') && !readLink(location.hash)
      ? 'Invalid shared link. Showing the first preset.'
      : '',
  )
  const m = useModel()
  const [focus, setFocus] = useState(-1)
  const playing = state.kind === 'challenge'
  const d = task(state)
  const limits = playing ? { confidence: levels[state.level].goal, rejection: 0 } : state.thresholds
  const best = m.result && decide(m.result.scores, limits).best
  const summary =
    playing && best
      ? `Arc-decide · ${levels[state.level].name} challenge — I ${best.choice !== levels[state.level].correct && best.probability >= limits.confidence ? 'fooled' : 'tried to fool'} the model. It picked ${best.choice} (${percent(best.probability, 1)}). Can you beat it?`
      : ''
  function change(next: State) {
    if (m.progress) m.stop()
    if (
      next.kind !== state.kind ||
      (next.kind === 'playground' && state.kind === 'playground' && next.preset !== state.preset)
    )
      setFocus(-1)
    m.clear()
    warn('')
    setState(next)
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  }
  function toggle() {
    if (playing) change(previous.current)
    else {
      previous.current = state
      change(challenge())
    }
  }
  useEffect(() => {
    function navigate() {
      m.stop()
      setFocus(-1)
      m.clear()
      setPanel(undefined)
      const shared = readLink(location.hash)
      setState(shared ?? preset(0))
      warn(shared || !location.hash ? '' : 'Invalid shared link. Showing the first preset.')
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  useEffect(() => {
    if (m.result && matchMedia('(max-width: 720px)').matches) {
      document.getElementById('output')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [m.result])
  function run() {
    if (m.progress || panel) return
    const issue = validate(state)
    warn(issue)
    if (issue) return
    setFocus(-1)
    m.run(d)
    if (matchMedia('(max-width: 720px)').matches)
      document.getElementById('output')?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        run()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  return (
    <>
      <Header playing={playing} toggle={toggle} />
      <main className="shell workspace">
        <Catalogue
          state={state}
          change={change}
          selected={
            m.result && decide(m.result.scores, limits).decision
              ? m.result.scores.indexOf(best!)
              : -1
          }
          focus={focus}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run()
          }}
        >
          <div className="title-row">
            <h1>{playing ? 'Can you fool the model?' : titles[state.preset]}</h1>
            <div className="tools">
              <button
                type="button"
                title="Reset example"
                aria-label="Reset example"
                disabled={!!m.progress}
                onClick={() => change(playing ? challenge(state.level) : preset(state.preset))}
              >
                <RotateCcw size={15} /> Reset
              </button>
              <button type="button" onClick={() => setPanel('python')}>
                <CodeXml size={17} /> Python
              </button>
              <button type="button" onClick={() => setPanel('share')}>
                <Link2 size={16} /> Share
              </button>
            </div>
          </div>
          <fieldset disabled={!!m.progress}>
            {playing ? (
              <Game state={state} change={change} />
            ) : (
              <Editor value={d} edit={(decision) => change({ ...state, decision })} />
            )}
          </fieldset>
          <ChoiceTable
            state={state}
            model={m}
            limits={limits}
            focus={setFocus}
            update={(thresholds) => {
              if (!playing) {
                setState({ ...state, thresholds })
                if (location.hash)
                  history.replaceState(null, '', location.pathname + location.search)
              }
            }}
            edit={(choices) => {
              if (!playing) change({ ...state, decision: { ...d, choices } })
            }}
          />
          {warning && (
            <p role="alert" className="notice">
              {warning}
            </p>
          )}
          <div className="run-row" id="output">
            {m.progress ? (
              <button type="button" className="primary" onClick={m.stop}>
                Cancel run
              </button>
            ) : (
              <button type="submit" className="primary">
                {playing ? 'Run challenge' : 'Run decision'}
                <kbd>{/Mac/.test(navigator.platform) ? <Command size={13} /> : 'Ctrl '} ↵</kbd>
              </button>
            )}
            <Output state={state} limits={limits} model={m} open={setPanel} />
          </div>
        </form>
      </main>
      <footer className="shell">
        <span>
          Built by the{' '}
          <a href="https://github.com/arc53/DocsGPT" target="_blank" rel="noreferrer">
            DocsGPT team <ArrowUpRight size={13} />
          </a>
        </span>
      </footer>
      {panel && (
        <Modal
          panel={panel}
          close={() => setPanel(undefined)}
          summary={summary}
          text={
            panel === 'share'
              ? link(state)
              : panel === 'python'
                ? python(d, limits)
                : asJson(m.result!, limits)
          }
        />
      )}
    </>
  )
}
