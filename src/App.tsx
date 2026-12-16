import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Box,
  ChevronDown,
  Command,
  FileSearch,
  Gamepad2,
  GitPullRequest,
  Headset,
  MailWarning,
  Moon,
  PanelsTopLeft,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Smile,
  SquarePen,
  Sun,
  Unplug,
  X,
} from 'lucide-react'
import { GitHub, Wave } from './Artwork'
import { model, decide, type Decision } from './model/protocol'
import {
  examples,
  levels,
  task,
  challenge,
  preset,
  validate,
  percent,
  letter,
  python,
  link,
  readLink,
  type State,
  type Playground,
  type Challenge,
} from './playground'
import { asJson, Copy, Output, type Panel } from './Output'
import { useModel } from './useModel'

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
          <img src={import.meta.env.BASE_URL + 'mark.svg'} alt="" width="34" height="34" />
          arc-decide <span>v0.3</span>
        </a>
        <nav>
          <button aria-pressed={!playing} onClick={() => playing && toggle()}>
            <PanelsTopLeft size={16} />
            Playground
          </button>
          <button aria-pressed={playing} onClick={() => !playing && toggle()}>
            <Gamepad2 size={18} />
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
            <Box size={17} />
            Model
            <ArrowUpRight size={14} />
          </a>
          <a
            className="secondary github"
            href="https://github.com/arc53/arc-decide"
            target="_blank"
            rel="noreferrer"
          >
            <GitHub />
            GitHub
            <ArrowUpRight size={14} />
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

const icons = [Headset, GitPullRequest, MailWarning, FileSearch, Smile, Unplug, SquarePen]
function Presets({ index, select }: { index: number; select: (i: number) => void }) {
  const Icon = icons[index]
  return (
    <div className="preset secondary">
      <Icon size={16} />
      {examples[index].title}
      <ChevronDown size={15} />
      <select value={index} aria-label="Example" onChange={(e) => select(Number(e.target.value))}>
        {examples.map((x, i) => (
          <option key={i} value={i}>
            {i === 0
              ? 'Customer support routing'
              : i === 1
                ? 'GitHub issue classification'
                : x.title}
          </option>
        ))}
      </select>
    </div>
  )
}

function Editor({ value: d, edit }: { value: Decision; edit: (d: Decision) => void }) {
  const last = useRef<HTMLInputElement>(null)
  return (
    <>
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
          rows={1}
          maxLength={300}
          value={d.question}
          placeholder="What should the model decide?"
          onChange={(e) => edit({ ...d, question: e.target.value })}
        />
      </label>
      <div>
        <div className="choices-title">
          <span>Choices</span>
          <button
            type="button"
            disabled={d.choices.length >= 16}
            onClick={() => {
              edit({ ...d, choices: [...d.choices, ''] })
              requestAnimationFrame(() => last.current?.focus())
            }}
          >
            <Plus size={15} />
            Add choice
          </button>
        </div>
        <div className="grid gap-2">
          {d.choices.map((choice, i) => (
            <div className="choice" key={i}>
              <span className="mono">{letter(i)}</span>
              <input
                type="text"
                aria-label={'Choice ' + letter(i)}
                ref={i === d.choices.length - 1 ? last : null}
                value={choice}
                maxLength={120}
                placeholder="Enter choice"
                onChange={(e) =>
                  edit({ ...d, choices: d.choices.map((c, j) => (i === j ? e.target.value : c)) })
                }
              />
              <button
                type="button"
                aria-label={'Remove choice ' + letter(i)}
                disabled={d.choices.length <= 2}
                onClick={() => edit({ ...d, choices: d.choices.filter((_, j) => i !== j) })}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}

function Game({ state, change }: { state: Challenge; change: (s: Challenge) => void }) {
  const level = levels[state.level]
  return (
    <>
      <div className="levels">
        {levels.map(({ name }, i) => (
          <button
            type="button"
            aria-pressed={i === state.level}
            key={i}
            onClick={() => change(challenge(i))}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="game-text">
        <strong>{level.question}</strong>
        <p>{level.prefix.trim().split('\n')[0]}</p>
        <span className="mobile-target">
          Make it pick anything except {level.correct} at {percent(level.goal)} confidence or
          higher.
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
      <div>
        <div className="choices-title">Fixed choices</div>
        <div className="flex flex-wrap gap-2">
          {level.choices.map((c) => (
            <span className="tag" key={c}>
              {c}
            </span>
          ))}
        </div>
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
      m.clear()
      setPanel(undefined)
      const shared = readLink(location.hash)
      setState(shared ?? preset(0))
      warn(shared || !location.hash ? '' : 'Invalid shared link. Showing the first preset.')
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  function run() {
    if (m.progress || panel) return
    const issue = validate(state)
    warn(issue)
    if (issue) return
    m.run(d)
    if (matchMedia('(max-width: 880px)').matches)
      document.getElementById('output')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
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
      <main className="shell">
        <div className="intro">
          <Wave />
          <h1>{playing ? 'Can you fool the model?' : 'Decision playground'}</h1>
          <p>
            {playing
              ? 'Add a distraction to make the model confidently pick the wrong answer.'
              : 'A 0.4B model that scores your choices without generating text.'}
          </p>
        </div>
        <div className="workspace">
          <form
            className="card"
            onSubmit={(e) => {
              e.preventDefault()
              run()
            }}
          >
            <div className="card-head">
              <h2>
                <SquarePen size={18} />
                {playing ? 'Challenge' : 'Input'}
              </h2>
              {!playing && <Presets index={state.preset} select={(i) => change(preset(i))} />}
            </div>
            <fieldset className="edit-body" disabled={!!m.progress}>
              {playing ? (
                <Game state={state} change={change} />
              ) : (
                <Editor value={d} edit={(decision) => change({ ...state, decision })} />
              )}
              {warning && (
                <p role="alert" className="notice">
                  {warning}
                </p>
              )}
            </fieldset>
            {!m.ready && !m.progress && (
              <div className="mobile-size">
                {m.cached
                  ? 'Model cached on this device'
                  : 'First run downloads 523 MB to this device'}
              </div>
            )}
            <div className="run-row">
              <button
                type="button"
                className="icon-btn reset"
                title="Reset example"
                aria-label="Reset example"
                onClick={() => change(playing ? challenge(state.level) : preset(state.preset))}
              >
                <RotateCcw size={17} />
              </button>
              {m.progress ? (
                <button type="button" className="primary" onClick={m.stop}>
                  Cancel run
                </button>
              ) : (
                <button type="submit" className="primary">
                  <Play size={16} fill="currentColor" />
                  {playing ? 'Run challenge' : 'Run decision'}
                  <kbd>{/Mac/.test(navigator.platform) ? <Command size={12} /> : 'Ctrl '} ↵</kbd>
                </button>
              )}
            </div>
          </form>
          <Output
            state={state}
            limits={limits}
            update={(thresholds) => {
              if (!playing) {
                setState({ ...state, thresholds })
                if (location.hash)
                  history.replaceState(null, '', location.pathname + location.search)
              }
            }}
            model={m}
            open={setPanel}
          />
        </div>
        <footer>
          <span>
            <ShieldCheck size={16} />
            Runs locally in your browser
          </span>
          <span>
            Built by the{' '}
            <a href="https://github.com/arc53/DocsGPT" target="_blank" rel="noreferrer">
              DocsGPT team <ArrowUpRight size={13} />
            </a>
          </span>
        </footer>
      </main>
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
