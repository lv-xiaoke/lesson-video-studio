"""Single-worker, local-only CosyVoice 3 inference over JSON lines on stdio."""
import base64
import hashlib
import io
import json
import logging
import os
from pathlib import Path
import sys
import traceback

output = sys.stdout
sys.stdout = sys.stderr  # Library banners and diagnostics must not enter the protocol.
home = Path.cwd()
for key in ["HF_HOME", "MODELSCOPE_CACHE", "NUMBA_CACHE_DIR", "MPLCONFIGDIR", "TORCH_HOME"]:
    os.environ[key] = str(home / "cache" / key)
os.environ.update(HF_HUB_OFFLINE="1", TRANSFORMERS_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1",
                  TOKENIZERS_PARALLELISM="false", MPLBACKEND="Agg")
sys.path[:0] = [str(home / "upstream"), str(home / "upstream/third_party/Matcha-TTS")]
dlls = []
if sys.platform == "win32":
    for sub in ("bin", "Library/bin"):
        path = Path(sys.base_prefix) / sub
        if path.is_dir():
            os.environ["PATH"] = str(path) + os.pathsep + os.environ["PATH"]
            dlls.append(os.add_dll_directory(str(path)))

import torch
import soundfile as sf
import numpy as np
from scipy.signal import butter, sosfilt
from cosyvoice.cli import cosyvoice
from cosyvoice.cli import frontend
from cosyvoice.utils.common import set_all_random_seed

logging.getLogger().setLevel(logging.ERROR)
torch.set_num_threads(6)
RATE = 24000
INSTRUCTIONS = {
    "natural": "请用轻松亲切、自然的语气讲故事，语速适中。",
    "explain": "像给朋友讲解一个有趣的知识点，语气轻快，重点清晰，语速适中。",
    "story": "用生动、有起伏的语气表演这段台词，根据上下文自然地表达情绪。",
}


def load_model():
    if not torch.cuda.is_available():
        raise RuntimeError("cuda unavailable")
    # Keep the official inference graph. The training-only YAML sections pull
    # in a discriminator and dataset readers that the Windows runtime omits.
    loader = cosyvoice.load_hyperpyyaml

    def inference_yaml(stream, overrides):
        yaml = stream.read()
        graph = yaml[:yaml.index("# gan related module")]
        graph += yaml[yaml.index("get_tokenizer: !name:"):yaml.index("tokenize: !name:")]
        graph += yaml[yaml.index("feat_extractor: !name:"):yaml.index("compute_fbank: !name:")]
        return loader(io.StringIO(graph), overrides=overrides)

    cosyvoice.load_hyperpyyaml = inference_yaml
    try:
        model = cosyvoice.AutoModel(model_dir=str(home / "model"), fp16=False)
    finally:
        cosyvoice.load_hyperpyyaml = loader
    if model.sample_rate != RATE:
        raise RuntimeError("unexpected sample rate")
    return model


# CosyVoice opens the reference three times for the speaker, features and tokens.
original_load = frontend.load_wav
def read_reference(wav, *args, **kwargs):
    return original_load(io.BytesIO(wav) if isinstance(wav, bytes) else wav, *args, **kwargs)


frontend.load_wav = read_reference


def prepare_reference(model, req):
    data = Path(req["reference"]).read_bytes()
    if hashlib.sha256(data).hexdigest() != req["hash"]:
        raise ValueError("reference changed")
    audio, rate = sf.read(io.BytesIO(data), dtype="float32")
    if rate != RATE or audio.ndim != 1 or not 3 * RATE <= len(audio) <= 30 * RATE:
        raise ValueError("invalid reference")
    if req["style"] == "clone":
        # The entire recording and transcript must correspond in zero-shot mode.
        instruction = "You are a helpful assistant.<|endofprompt|>" + req["transcript"]
    else:
        instruction = "You are a helpful assistant. " + INSTRUCTIONS[req["style"]] + "<|endofprompt|>"
        # Instruction mode only needs a short timbre sample. Avoid a loud onset.
        if len(audio) > 8 * RATE:
            block = RATE // 50
            center = len(audio) - int(6.35 * RATE)
            candidates = range(center - RATE//2, center + RATE//2, block)
            cut = min(candidates, key=lambda j: np.mean(audio[j:j+block] ** 2))
            audio = audio[cut:]
            buf = io.BytesIO()
            sf.write(buf, audio, RATE, format="WAV", subtype="PCM_16")
            data = buf.getvalue()
    # add_zero_shot_spk caches the prompt tokens as well as the voice. For
    # instruct2 the frontend drops the speech tokens and retains our style.
    model.add_zero_shot_spk(instruction, data, "current")
    return instruction


def clean(samples):
    if len(samples) < RATE * .25 or not np.isfinite(samples).all():
        raise ValueError("invalid samples")
    y = sosfilt(butter(3, 75, fs=RATE, btype="highpass", output="sos"), samples)
    frame = RATE // 100
    rms = np.sqrt(np.mean(y[:len(y)//frame*frame].reshape(-1, frame)**2, axis=1))
    audible = np.flatnonzero(rms > max(.004, rms.max() * .031))
    if len(audible) < 8:
        raise ValueError("empty speech")
    # Keep pre-roll for unvoiced initials and a tail for final consonants.
    a = max(0, (audible[0]-8)*frame)
    b = min(len(y), (audible[-1]+12)*frame)
    y = y[a:b]
    y[:240] *= np.linspace(0, 1, 240)
    y[-240:] *= np.linspace(1, 0, 240)
    y *= min(.96 / np.max(np.abs(y)), .105 / np.std(y))
    return np.rint(y * 32767).astype("<i2").tobytes()


def reply(obj):
    print(json.dumps(obj, separators=(",", ":")), file=output, flush=True)


def main():
    model = load_model()
    last = None
    for line in sys.stdin:
        req = json.loads(line)
        identity = (req["hash"], req["style"], req["transcript"])
        if identity != last:
            prompt = prepare_reference(model, req)
            last = identity
        set_all_random_seed(req["seed"])
        infer = model.inference_zero_shot if req["style"] == "clone" else model.inference_instruct2
        result = infer(req["text"], prompt, None, zero_shot_spk_id="current", stream=False, text_frontend=False)
        samples = torch.cat([part["tts_speech"] for part in result], dim=1).flatten().float().numpy()
        reply({"pcm": base64.b64encode(clean(samples)).decode("ascii")})


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        # Do not return local paths, prompts or tracebacks to the browser.
        code = "oom" if isinstance(error, torch.cuda.OutOfMemoryError) else "failed"
        if str(error) == "cuda unavailable":
            code = "cuda"
        reply({"error": code})
        traceback.print_exc(file=sys.stderr)
        sys.exit(1)
