"""Checks fresh recordings against the text, with a speech recogniser. Temporary."""
import difflib, json, re, statistics, subprocess, sys, urllib.request
import numpy
from faster_whisper import WhisperModel

SITE = "http://localhost:3000"
get = lambda path: json.load(urllib.request.urlopen(SITE + path))
plain = lambda text: re.sub(r"[^a-z0-9 ]", "", text.lower().replace("-", " ")).split()
model = WhisperModel("base.en", device="cpu", compute_type="int8")
releases = {a["slug"]: a["release"] for a in get("/api/voice")}
fresh = [line.split(":")[0] for line in open(sys.argv[1]) if re.match(r"[a-z0-9-]+: \d+ seconds", line)]
for slug in ["how-national-semiconductor-became-the-animals-of-silicon-valley", "why-forced-professionalism-is-killing-your-authority", *fresh][:5]:
    subprocess.run(["gh", "release", "download", releases[slug], "-p", f"{slug}.*", "-D", "got", "--clobber"], check=True)
    listing, script = json.load(open(f"got/{slug}.json")), get(f"/api/voice/{slug}/script")
    length = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f"got/{slug}.mp3"], capture_output=True, text=True).stdout)
    loud = [l for l in subprocess.run(["ffmpeg", "-i", f"got/{slug}.mp3", "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr.splitlines() if " I: " in l][-1].split()[1]
    lines = listing["lines"]
    said = {(l["from"], l["to"]): l["spoken"] for l in script["lines"]}
    ours = [(w, line[2] + t) for line in lines if len(line) > 4 for w, t in zip(said[line[0], line[1]].split(), line[4])]
    sound = numpy.frombuffer(subprocess.run(["ffmpeg", "-loglevel", "error", "-i", f"got/{slug}.mp3", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout, numpy.float32)
    heard = [(w.word, w.start) for s in model.transcribe(sound, word_timestamps=True)[0] for w in s.words]
    a = [(p, t) for w, t in ours for p in plain(w)[:1]]; b = [(p, t) for w, t in heard for p in plain(w)[:1]]
    blocks = difflib.SequenceMatcher(None, [w for w, _ in a], [w for w, _ in b], autojunk=False)
    gaps = [b[j + k][1] - a[i + k][1] for i, j, n in blocks.get_matching_blocks() for k in range(n)]
    same = sum(n for *_, n in blocks.get_matching_blocks()) / max(1, len(a))
    odd = [(" ".join(w for w, _ in a[i:j]), " ".join(w for w, _ in b[k:l])) for tag, i, j, k, l in blocks.get_opcodes() if tag != "equal"]
    print("CHECKED", slug, json.dumps(dict(lines=len(lines), of=len(script["lines"]), timed=sum(len(l) > 4 for l in lines), seconds=round(length), listed=lines[-1][3], lufs=loud,
          understood=round(same, 3), median_gap=round(statistics.median(gaps), 2), within_300ms=round(sum(abs(g - statistics.median(gaps)) < .3 for g in gaps) / len(gaps), 3))), flush=True)
    print("ODD", odd[:14], flush=True)
