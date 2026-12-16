"""Produce fresh browser comparison data with the published Python client.

Run from the root of this repository. No scores are shipped to the app.
"""
import hashlib
import json
from pathlib import Path
import shutil
import sys
import time
from urllib.request import urlopen

REVISION = "c804955b550f67aee3384da243342ec2f9972683"
ROOT = Path(".reference").resolve()
FILES = {
    "arc_decide.py": "cee79b1be00e04d1bc12b67b419f3600c841e8c85f8b6011424138e48af1dfab",
    "arc_decide_onnx.py": "4eca378c0bba3e4d42d185d92acc536f6cd17572dc4ba8e3b977dd54ed2bcbf5",
    "onnx/arcd_serving.json": "b319915981bc91612dac313c068c8c3d435153e055889194e80eb9893b685d84",
    "onnx/config.json": "39f7d111a6c36fd1fe9fd41830417b8ca870c4c83c786c1b30396327493bb442",
    "onnx/model.onnx": "cd8729e7814253ef763eb42d655d0858919765a28bd16b31aa3a6e1cabdd00d6",
    "onnx/model.onnx.data": "0ee8a6c1725f3019285b0b528d5cdb9bcff7281035eb10647cbb3aa16979417f",
    "onnx/tokenizer.json": "be75606093db2094d7cd20f3c2f385c212750648bd6ea4fb2bf507a6a4c55506",
    "onnx/tokenizer_config.json": "5f007d04324afa93876e2a484190e868136c69dfe0e1a29a1063eae583df9d32",
}


def fetch():
    for name, digest in FILES.items():
        dest = ROOT / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        if not dest.exists():
            url = f"https://huggingface.co/Arc53/arc-decide-0.4b-v0.3/resolve/{REVISION}/{name}"
            with urlopen(url, timeout=120) as response, dest.open("wb") as file:
                shutil.copyfileobj(response, file)
        with dest.open("rb") as file:
            if hashlib.file_digest(file, "sha256").hexdigest() != digest:
                raise ValueError(f"Checksum mismatch. Remove {dest} and retry.")


def main():
    fetch()
    sys.path.insert(0, str(ROOT))
    from arc_decide import prefix_text
    from arc_decide_onnx import Decider

    client = Decider(str(ROOT / "onnx"), threads=4)
    examples = json.loads(Path("src/examples.json").read_text())[:-1]
    examples.append({
        "title": "Custom decision",
        "text": "¿Me ayudas? 退款 por favor! 👋\nMy card was charged twice.",
        "question": "Which topic fits this message?",
        "choices": ["Shipping", "Refunds", "Account", "Product details", "Other"],
    })
    records = []
    for case in examples:
        question = {"type": "choice", "instructions": case["question"],
                    "criteria": dict.fromkeys(case["choices"], "")}
        state = {"text": case["text"]}
        prompts = [prefix_text(client.state_text(state)), *client.suffixes(question)]
        tokens = [client.tokenizer.encode(p) for p in prompts]
        start = time.perf_counter()
        result = client.decide(state, {"branch": question})["branch"]
        elapsed = (time.perf_counter() - start) * 1000
        print(f"{case['title']}: {result['choice']}, {elapsed:.1f} ms")
        records.append(dict(case=case, tokens=tokens, result=result, ms=elapsed))
    (ROOT / "expected.json").write_text(json.dumps(records, indent=2))


if __name__ == "__main__":
    main()
