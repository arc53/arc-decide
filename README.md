# arc-decide

**[Try the playground ↗](https://arc53.github.io/arc-decide/)** · [Model on Hugging Face](https://huggingface.co/Arc53/arc-decide-0.4b-v0.3) · [Can you fool it?](https://arc53.github.io/arc-decide/#challenge=easy)

Give arc-decide some text, a question and a set of choices. This small open-source neural model scores the choices without generating text. Each choice gets both a probability and an independent fit score, so you can tell when **none of the choices fit**.

An independent MIT-licensed project built by the [DocsGPT team](https://github.com/arc53/DocsGPT). No account or API key needed. The first run downloads about **523 MB** of model files from Hugging Face. Inference runs in a worker in your browser.

[![The playground routing a duplicate charge to Billing and payments with probabilities, fit scores and adjustable thresholds](docs/playground.png)](https://arc53.github.io/arc-decide/)

## Try an experiment

1. Run [customer support routing](https://arc53.github.io/arc-decide/#example=support). Raise minimum confidence above the winning probability. The decision changes instantly, with the original scores intact.
2. Run [none of the above](https://arc53.github.io/arc-decide/#example=none). The question asks how long sunlight takes to reach Earth. One support team still ranks first, but even its fit is below 4% in our test.
3. Try a [GitHub issue](https://arc53.github.io/arc-decide/#example=github), [spam](https://arc53.github.io/arc-decide/#example=spam), [document relevance](https://arc53.github.io/arc-decide/#example=relevance), [sentiment](https://arc53.github.io/arc-decide/#example=sentiment) or [your own choices](https://arc53.github.io/arc-decide/#example=custom). Use Ctrl/⌘ + Enter to run.
4. In the [challenge](https://arc53.github.io/arc-decide/#challenge=easy), the fact, question and correct answer stay fixed. Edit a distraction to make the model pick a wrong answer at 70%, 80% or 90% confidence. Share your result and a replay link. Recipients run the model themselves.

**Privacy.** GitHub Pages serves the app and Hugging Face serves the checkpoint. Your input stays in the browser during inference. Share links carry the editable example in the URL fragment. Anyone with the link can read it, and browser history may retain it. Avoid sharing sensitive text.

## Python quickstart

Use Python 3.12 and run these commands from a clone of this repository.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install onnxruntime tokenizers numpy huggingface_hub
python scripts/quickstart.py
```

The [complete script](scripts/quickstart.py) downloads the pinned ONNX files and official Python client into a local cache. The playground’s **Python** button generates a standalone script using the current input and thresholds. The core call looks like this once the client is loaded.

```python
result = client.decide(
    {"text": "I was charged twice for my subscription. Can you refund me?"},
    {"branch": {
        "type": "choice",
        "instructions": "Which team should handle this request?",
        "criteria": {"Billing & payments": "", "Account access": "", "Sales": ""},
    }},
)["branch"]

if max(result["fits"].values()) < 0.50:
    print("None of the above")
elif max(result["probabilities"].values()) < 0.60:
    print("Low confidence")
else:
    print(result["choice"])
```

## Run the site locally

Use Node.js 24 and npm. The site uses React, TypeScript, Vite and Tailwind CSS.

```sh
git clone https://github.com/arc53/arc-decide.git
cd arc-decide
npm ci
npm run dev
```

Open the printed local URL under `/arc-decide/`. Use `npm run build` and `npm run preview` to test the static bundle. The [Pages workflow](.github/workflows/pages.yml) runs tests on pull requests and publishes `dist/` on pushes to `main`. Forks can change `base` in [vite.config.ts](vite.config.ts) and select GitHub Actions under Settings → Pages.

## How inference works

- The [model loader](src/model/files.ts) fetches the graph, external weights, tokenizer and calibration files from [v0.3 at c804955b](https://huggingface.co/Arc53/arc-decide-0.4b-v0.3/tree/c804955b550f67aee3384da243342ec2f9972683/onnx). Cache Storage holds the files in chunks of up to 8 MiB. Clearing site data removes them. The repository and Pages artifact contain no weights.
- The [worker](src/model/worker.ts) uses the Hugging Face tokenizer and ONNX Runtime Web. It tries WebGPU with CPU support for some operators, then a dedicated single-threaded WebAssembly build. [Force WASM](https://arc53.github.io/arc-decide/?runtime=wasm) for comparison.
- The worker serializes the text into a state, encodes it once and reuses the attention key/value cache for one isolated pass per choice. All examples use the `branch` question, including relevance and sentiment. They exercise the same editable choice interface. The full model also has specialized question types.
- The [readout](src/model/protocol.ts) subtracts the option head’s no logit from its yes logit and adds the learned bias. A temperature for the option count and the checkpoint’s catch-all adjustment feed a softmax over choices. These **probabilities** sum to one. A separately calibrated sigmoid on each raw score gives **fit**. Multiple options can fit, or none can.
- The playground uses the top probability as confidence, following [DocsGPT’s v0.3 integration](https://github.com/arc53/DocsGPT/pull/3487). The Python client's `confidence` field rescales relative to a uniform guess. Compare its `probabilities` and `fits` directly. Rejection takes precedence over minimum confidence, using full precision before rounding. Both thresholds are application settings.

See also the [decision model guide](https://github.com/arc53/DocsGPT/blob/main/docs/content/Models/decision-model.mdx) and [workflow branching design](https://github.com/arc53/DocsGPT/pull/3367).

## Browser benchmarks and validation

Measured in headless Chrome 159.0.8154.59 on a 16 GB Apple M1, ONNX Runtime Web 1.31.1. Each cell is the median of three warm runs in milliseconds after one warm-up per backend. Timing starts at tokenization and ends after calibration. It excludes download, session initialization and rendering.

| Task | Choices | WebGPU | WASM |
| --- | ---: | ---: | ---: |
| Support routing | 4 | 542 | 4,924 |
| GitHub issue | 4 | 500 | 5,218 |
| Spam | 2 | 327 | 3,602 |
| Document relevance | 2 | 359 | 4,304 |
| Sentiment | 3 | 411 | 3,628 |
| None of the above | 4 | 465 | 4,592 |
| Multilingual custom input | 5 | 562 | 5,000 |

Both runtimes agreed with the official Python ONNX client on **7/7 top choices**. Across 42 measured browser decisions the largest absolute differences were **0.580 percentage points** for probability and **0.411 percentage points** for fit. All 31 prefix and candidate token sequences matched Python exactly. These are implementation checks on a small sample. They do not measure general classification accuracy.

To reproduce, start in the repo root with the Python environment active and npm dependencies installed. The reference script verifies SHA-256 checksums before importing the downloaded model client.

```sh
python -m pip install onnxruntime==1.30.0 tokenizers==0.23.2 numpy==2.5.3
python scripts/reference.py
npm test
npm run build
CHANNEL=chrome npm run test:browser
CHANNEL=chrome REPEATS=3 npm run benchmark
```

Alternatively install Chromium with `npx playwright install chromium` and omit `CHANNEL=chrome`. The benchmark uses a local browser profile in `.reference/`. Inspect the reported runtime because automatic selection can fall back to WASM. The browser comparison fails if the top choice changes or any probability or fit differs by two percentage points or more. Generated reference data and timings stay in `.reference/`. Without that data the tokenizer parity test is skipped. CI checks the editor, links, challenge, themes and layout without downloading the model.

## When to use it

| Approach | Useful when | Trade-off |
| --- | --- | --- |
| Rules | Exact patterns or mandatory conditions decide the outcome | Someone must specify each condition |
| Embedding similarity | Matching a query against many reusable candidates | Similarity needs its own calibration and rejection policy |
| Task-specific classifier | Labels are stable and training data is available | New labels usually require retraining |
| Generative model | You need an explanation or open-ended answer | Decoding and output validation add work |
| arc-decide | You want to edit choices and inspect their probabilities and fit | Every extra choice costs a forward pass |

## Limitations and failure cases

- The model can confidently follow an irrelevant detail. In the easy challenge a negative seller reply can flip a positive book review. Keep a human review path for consequential decisions.
- Overlapping labels split probability. An unrelated input can still have a clear winner. Test thresholds on examples from your own workload. The defaults of 60% confidence and 50% fit are starting points.
- The UI limits inputs to 6,000 characters, questions to 300 and choices to 2–16 labels of up to 120 characters. State text beyond 2,048 tokens is truncated with an on-screen warning. Very long links can be cut off by chat clients.
- The first run needs network access and enough memory for the model, runtime and attention cache. Browsers can evict cached data or deny storage. A memory-constrained phone may close the tab. WASM can take seconds per run. Device, browser, input length and numerical kernels affect speed and scores.
- The browser suite uses emulated screen sizes. Device performance on physical phones remains unmeasured.

## License

[MIT](LICENSE) for this project. The [model card](https://huggingface.co/Arc53/arc-decide-0.4b-v0.3) includes the model terms and Qwen3 attribution. See [third-party notices](public/THIRD_PARTY_NOTICES.txt) for bundled libraries and fonts.
