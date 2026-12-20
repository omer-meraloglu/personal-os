"""Offline preflight by default. No weight loading until explicitly requested."""
import argparse
import hashlib
import importlib.metadata as metadata
import json
import os
from pathlib import Path
import subprocess
import sys


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(file):
    with file.open("rb") as stream:
        digest = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
        return digest.hexdigest()


def read(file):
    return json.loads(file.read_text(encoding="utf8"))


def preflight(dataset, base, rights):
    for file in [dataset / "manifest.json", dataset / "train.jsonl", rights]:
        check(file.is_file() and not file.is_symlink(), "Use regular local inputs")
    manifest = read(dataset / "manifest.json")
    check(type(manifest["variants"]) is int and 1 <= manifest["variants"] <= 100,
          "Unexpected variants")
    tool = Path(__file__).with_name("prepare.cjs")
    canonical = subprocess.check_output(["node", str(tool), "manifest", str(manifest["variants"])])
    check(manifest == json.loads(canonical), "Generator or split contract changed")
    check(sha(dataset / "train.jsonl") == manifest["dataSHA256"], "Training data changed")
    record = read(rights)
    for field in ("base", "revision", "license", "reviewer"):
        check(isinstance(record[field], str) and record[field].strip(), "Missing provenance")
    check(record["trainingAllowed"] is True and record["datasetReviewed"] is True,
          "Review training rights and dataset quality before proceeding")
    allowed = {"config.json", "model.safetensors", "tokenizer.json",
               "tokenizer_config.json", "LICENSE"}
    optional = {"special_tokens_map.json", "generation_config.json", "chat_template.jinja"}
    files = list(base.iterdir())
    names = {file.name for file in files}
    check(allowed <= names <= allowed | optional, "Use a reviewed, single safetensors export")
    check(all(file.is_file() and not file.is_symlink() for file in files),
          "Model inputs must be regular files")
    check({file.name: sha(file) for file in files} == record["sha256"], "Model files changed")
    config = read(base / "config.json")
    check(config.get("model_type") in ("llama", "qwen2", "mistral"), "Unsupported model")
    check(not any("auto_map" in x for x in [config, read(base / "tokenizer_config.json")]),
          "Custom loader code denied")
    versions = {}
    for package in ("torch", "transformers", "safetensors", "peft"):
        try:
            versions[package] = metadata.version(package)
        except metadata.PackageNotFoundError:
            versions[package] = None
    return {"dataset": manifest, "rights": record, "packages": versions}


def train(result, dataset, base, output):
    check(all(result["packages"].values()), "Missing training dependencies")
    check(not output.exists(), "Choose a new output directory")
    os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1",
                      HF_HUB_DISABLE_TELEMETRY="1", TOKENIZERS_PARALLELISM="false")

    def offline(event, _):
        if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto"}:
            raise RuntimeError("Network disabled")

    sys.addaudithook(offline)
    import torch
    from peft import LoraConfig, get_peft_model
    from transformers import AutoModelForCausalLM, AutoTokenizer, set_seed

    set_seed(12)
    opts = dict(local_files_only=True, trust_remote_code=False)
    tokenizer = AutoTokenizer.from_pretrained(base, **opts)
    batches = []
    for line in (dataset / "train.jsonl").read_text(encoding="utf8").splitlines():
        messages = json.loads(line)["messages"]
        prefix = tokenizer.apply_chat_template(messages[:-1], add_generation_prompt=True, return_dict=False)
        ids = tokenizer.apply_chat_template(messages, add_generation_prompt=False, return_dict=False)
        check(ids[:len(prefix)] == prefix and len(prefix) < len(ids) <= 2048,
              "Incompatible chat template or context length")
        labels = [-100] * len(prefix) + ids[len(prefix):]
        batches.append((torch.tensor([ids]), torch.tensor([labels])))
    model = AutoModelForCausalLM.from_pretrained(base, use_safetensors=True, **opts)
    adapter = get_peft_model(model, LoraConfig(task_type="CAUSAL_LM", r=4,
                             lora_alpha=8, target_modules=["q_proj", "v_proj"]))
    adapter.train()
    optimizer = torch.optim.AdamW((p for p in adapter.parameters() if p.requires_grad), lr=1e-4)
    losses = []
    for ids, labels in batches:
        optimizer.zero_grad()
        loss = adapter(input_ids=ids, labels=labels, use_cache=False).loss
        check(torch.isfinite(loss).item(), "Non-finite loss")
        loss.backward()
        optimizer.step()
        losses.append(loss.item())
    output.mkdir(mode=0o700)
    adapter.save_pretrained(output, safe_serialization=True)
    result.update(seed=12, epochs=1, losses=losses, adapterSHA256=sha(output/"adapter_model.safetensors"))
    (output / "lineage.json").write_text(json.dumps(result, indent=2), encoding="utf8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for name in ("dataset", "base", "rights"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--train-local", type=Path, metavar="NEW_DIRECTORY")
    args = parser.parse_args()
    try:
        result = preflight(args.dataset, args.base, args.rights)
    except (KeyError, OSError, TypeError, ValueError, subprocess.CalledProcessError) as exc:
        parser.error(f"Preflight failed: {exc}")
    print(json.dumps({"verified": "Data and file provenance", "packages": result["packages"]}))
    if args.train_local:
        train(result, args.dataset, args.base, args.train_local)
