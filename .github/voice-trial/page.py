"""One page with every sample, to listen to and choose from. Temporary."""
import base64, glob, html, json, os, subprocess
import numpy as np


def pitch(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    found = []
    for i in range(0, len(x) - 1024, 320):
        w = x[i:i + 1024]
        if np.sqrt((w ** 2).mean()) < 0.02:
            continue
        r = np.fft.irfft(abs(np.fft.rfft((w - w.mean()) * np.hanning(1024), 4096)) ** 2)[40:267]
        k = r.argmax()
        found.append(16000 / (k + 40))
    found = np.array(found)
    steps = 12 * np.log2(found / np.median(found))
    return float(np.median(found)), float(steps[abs(steps) < 9].std())


ENGINES = {"kokoro": "Kokoro", "pocket": "Pocket TTS", "chatterbox": "Chatterbox"}
ACCENTS = {"am": ", American", "bm": ", British"}
rows = []
for path in sorted(glob.glob("out/*.mp3"), key=lambda p: (list(ENGINES).index(os.path.basename(p).split("-")[0]), p)):
    engine, voice = os.path.basename(path)[:-4].split("-", 1)
    hz, lively = pitch(path)
    print("MEASURED", engine, voice, f"{hz:.0f} Hz, moves {lively:.1f} semitones", flush=True)
    accent = ACCENTS.get(voice[:2], "") if engine == "kokoro" else ""
    name = (voice[3:] if engine == "kokoro" else voice).replace("_", " ").title()
    depth = "deep" if hz < 105 else "medium" if hz < 130 else "light"
    sound = base64.b64encode(open(path, "rb").read()).decode()
    rows.append(f'<li><div><b>{html.escape(name)}</b><small>{ENGINES[engine]}{accent}, {depth} ({hz:.0f} Hz)</small></div>'
                f'<audio controls preload="metadata" src="data:audio/mpeg;base64,{sound}"></audio></li>')
text = "".join(f"<p>{html.escape(p)}</p>" for p in open(".github/voice-trial/text.txt").read().strip().split("\n\n"))
open("voices.html", "w").write(f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Voices to choose from</title><style>
:root {{ color-scheme: light dark }}
body {{ max-width: 720px; margin: 0 auto; padding: 32px 20px 60px; font: 17px/1.5 system-ui, sans-serif; background: light-dark(#faf9f5, #102329); color: light-dark(#102f35, #f7f4eb) }}
h1 {{ font: 500 34px/1.15 Georgia, serif; margin: 0 0 8px }}
details {{ margin: 14px 0 26px }} summary {{ cursor: pointer; padding: 8px 0 }}
ol {{ padding: 0; margin: 0; counter-reset: n; list-style: none }}
li {{ counter-increment: n; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; padding: 14px 0; border-top: 1px solid light-dark(#d9dcd3, #2b4349) }}
li::before {{ content: counter(n); width: 28px; font: 500 24px/1 Georgia, serif; color: light-dark(#a8541f, #e7b576) }}
li div {{ flex: 1 1 200px }} b, small {{ display: block }} small {{ opacity: .75 }} audio {{ flex: 1 1 280px; height: 44px }}
</style><h1>Voices to choose from</h1><p>Every voice is made by a computer and reads the same words from one of your articles. Reply with the number you like.</p>
<details><summary>The words they read</summary>{text}</details><ol>{"".join(rows)}</ol>
<script>document.addEventListener("play", (e) => document.querySelectorAll("audio").forEach((a) => a !== e.target && a.pause()), true)</script></html>""")
