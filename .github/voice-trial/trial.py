import json, os, re, subprocess, sys, time
import numpy as np, soundfile as sf

engine = sys.argv[1]
text = open(os.path.join(os.path.dirname(__file__), "text.txt")).read().strip()
paras = [re.sub(r"\s+", " ", p) for p in text.split("\n\n")]
os.makedirs("out", exist_ok=True)
rows = []


def save(name, parts, rate, took):
    gap = np.zeros(int(rate * 0.55), dtype=np.float32)
    audio = np.concatenate([x for p in parts for x in (np.asarray(p, dtype=np.float32).reshape(-1), gap)][:-1])
    seconds = len(audio) / rate
    sf.write(f"out/{name}.wav", audio, rate)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"out/{name}.wav", "-ac", "1", "-b:a", "64k", f"out/{name}.mp3"], check=True)
    os.remove(f"out/{name}.wav")
    rows.append(dict(name=name, seconds=round(seconds, 1), times_realtime=round(seconds / took, 2)))
    print("SAMPLE", json.dumps(rows[-1]), flush=True)


if engine == "kokoro":
    from kokoro import KPipeline
    for v in ["am_michael", "am_fenrir", "am_puck", "bm_george", "bm_fable"]:
        pipe = KPipeline(lang_code=v[0], repo_id="hexgrad/Kokoro-82M")
        t = time.time()
        save("kokoro-" + v, [np.concatenate([r.audio.numpy() for r in pipe(p, voice=v)]) for p in paras], 24000, time.time() - t)
elif engine == "pocket":
    from pocket_tts import TTSModel
    m = TTSModel.load_model()
    for v in ["michael", "paul", "george", "charles", "stuart_bell", "peter_yearsley", "bill_boerst"]:
        try:
            state = m.get_state_for_audio_prompt(v)
            t = time.time()
            save("pocket-" + v, [m.generate_audio(state, p).numpy() for p in paras], m.sample_rate, time.time() - t)
        except Exception as e:
            print("FAILED", v, repr(e)[:300], flush=True)
elif engine == "chatterbox":
    from chatterbox.tts import ChatterboxTTS
    m = ChatterboxTTS.from_pretrained(device="cpu")
    t = time.time()
    save("chatterbox-default", [m.generate(p).squeeze().numpy() for p in paras], m.sr, time.time() - t)
elif engine == "qwen":
    import torch
    from qwen_tts import Qwen3TTSModel
    m = Qwen3TTSModel.from_pretrained("Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice", device_map="cpu", dtype=torch.float32)
    for v in ["Ryan", "Aiden"]:
        t = time.time()
        parts = []
        for p in paras:
            w, rate = m.generate_custom_voice(text=p, language="English", speaker=v)
            parts.append(w[0])
        save("qwen-" + v.lower(), parts, rate, time.time() - t)
json.dump(rows, open(f"out/{engine}.json", "w"))
# second run: pinned versions
