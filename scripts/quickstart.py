# python -m pip install onnxruntime tokenizers numpy huggingface_hub
import json
import sys
from pathlib import Path
from huggingface_hub import snapshot_download

revision = "c804955b550f67aee3384da243342ec2f9972683"
root = snapshot_download(
    "Arc53/arc-decide-0.4b-v0.3", revision=revision,
    local_dir=Path.home() / ".cache" / "arc-decide" / revision,
    allow_patterns=["arc_decide.py", "arc_decide_onnx.py", "onnx/*"],
)
sys.path.insert(0, root)
from arc_decide_onnx import Decider

client = Decider(str(Path(root) / "onnx"))
text = "I was charged twice for my subscription this month. Can you refund the extra payment?"
question = "Which team should handle this request?"
choices = ["Billing & payments","Technical support","Account access","Sales inquiries"]
result = client.decide({"text": text}, {"branch": {
    "type": "choice",
    "instructions": question,
    "criteria": dict.fromkeys(choices, ""),
}})["branch"]
top = max(result["probabilities"].values())
fit = max(result["fits"].values())
decision = ("None of the above" if fit < 0.5 else
            "Low confidence" if top < 0.6 else result["choice"])
print(json.dumps(result, indent=2, ensure_ascii=False))
print("Decision", decision, "Top probability", top)
