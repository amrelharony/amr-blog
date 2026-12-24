"""Reads the articles aloud and keeps the recordings in this repository's releases.

Runs in .github/workflows/record-articles.yml, which needs no secrets: the site says what
there is to say (app/api/voice), Kokoro says it, and `gh` uploads a sound file and a list
of times for each article. lib/reader/recording.ts describes the list, and the player
falls back to the reader's own device for an article that has no recording, or whose text
has changed since.

    record.py plan              how many machines are needed, for the workflow
    record.py work 0 8          the first of eight machines
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zlib

SITE = os.environ.get("SITE_URL", "https://fintechbilinguals.amrelharony.com")
VOICE, NAME = "am_michael", "Michael"
RATE = 24000
# Seconds of silence after a sentence, by what follows it.
PAUSES = {"sentence": 0.32, "paragraph": 0.62, "section": 0.95}
# Edits are looked for in this many of the first articles, the newest and most read, and in
# a different part of the others every six hours, which gets through them all in ten days.
WATCHED, PARTS = 320, 40
MACHINES, SHARE = 8, 60
MINUTES = float(os.environ.get("MINUTES", 300))


def get(path, waits=(5, 15)):
    for wait in (*waits, None):
        try:
            request = urllib.request.Request(SITE + path, headers={"User-Agent": "record-articles"})
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)
        except (OSError, ValueError):
            if wait is None:
                raise
            time.sleep(wait)


def gh(*arguments, check=True):
    return subprocess.run(["gh", *arguments], check=check, capture_output=True, text=True).stdout


def label(script):
    """Says what is in a recording: the voice and the fingerprint of what it says."""
    return f"{VOICE}.{script['text']}"


def kept():
    """The labels of the recordings there are, by article."""
    lines = gh("api", "--paginate", "repos/{owner}/{repo}/releases?per_page=100",
               "--jq", '.[] | select(.tag_name | startswith("voice-")) | .id')
    found = {}
    for release in lines.split():
        for line in gh("api", "--paginate", f"repos/{{owner}}/{{repo}}/releases/{release}/assets?per_page=100",
                       "--jq", '.[] | select(.name | endswith(".json")) | [.name, .label] | @tsv').splitlines():
            name, _, text = line.partition("\t")
            found[name.removesuffix(".json")] = text
    return found


def due():
    """The articles that have no recording in this voice, or one of an older text."""
    done, part = kept(), int(time.time() // 21600) % PARTS
    for rank, article in enumerate(get("/api/voice")):
        before = done.get(article["slug"], "")
        watched = rank < WATCHED or rank % PARTS == part
        try:
            if not before.startswith(f"{VOICE}.") or watched and label(get(f"/api/voice/{article['slug']}/script")) != before:
                yield article
        except urllib.error.HTTPError as error:
            # Taken offline since the list was made. The others still need recording.
            if error.code != 404:
                raise


def plan():
    # A merge starts this while the site is still being put online.
    releases = {article["release"] for article in get("/api/voice", waits=(30, 60, 120, 240))}
    there = set(gh("api", "--paginate", "repos/{owner}/{repo}/releases?per_page=100", "--jq", ".[].tag_name").split())
    for release in sorted(releases - there):
        gh("release", "create", release, "--latest=false", "--title", f"Recordings {release.removeprefix('voice-')}",
           "--notes", "Articles read aloud by a computer voice, made by scripts/record.py for the article reader.")
    count = len(list(due()))
    machines = min(MACHINES, -(-count // SHARE))
    print(f"{count} articles to record on {machines} machines")
    with open(os.environ["GITHUB_OUTPUT"], "a") as output:
        output.write(f"machines={json.dumps(list(range(machines)))}\n")


def word_starts(text, tokens):
    """When each word of a text begins, from the times of the voice's own tokens."""
    times = []
    for token in tokens:
        times += [token["start"]] * len(re.sub(r"\s", "", token["text"]))
    if len(times) != len(re.sub(r"\s", "", text)):
        return None
    starts, letter, last = [], 0, 0.0
    for word in text.split():
        heard = next((time for time in times[letter:letter + len(word)] if time is not None), last)
        last = max(last, heard)
        starts.append(last)
        letter += len(word)
    return starts


def kokoro():
    import numpy
    from kokoro import KPipeline
    pipeline = KPipeline(lang_code=VOICE[0], repo_id="hexgrad/Kokoro-82M")

    def say(text):
        sound, tokens, offset = [], [], 0.0
        for part in pipeline(text, voice=VOICE):
            if part.audio is None:
                continue
            sound.append(part.audio.numpy())
            tokens += [{"text": token.text, "start": None if token.start_ts is None else token.start_ts + offset} for token in part.tokens or []]
            offset += len(sound[-1]) / RATE
        return (numpy.concatenate(sound) if sound else numpy.zeros(0, numpy.float32)), word_starts(text, tokens)
    return say


def record(lines, say):
    """The sound of an article and the times of its sentences."""
    import numpy
    sound, times, now = [], [], 0.0
    for line in lines:
        samples, words = say(line["spoken"])
        loud = numpy.flatnonzero(numpy.abs(samples) > 0.01)
        if not len(loud):
            continue
        # The voice's own silence goes, except for a breath, and the pauses are ours.
        first, last = max(0, loud[0] - RATE // 25), min(len(samples), loud[-1] + RATE // 12)
        samples = samples[first:last]
        lead, length = first / RATE, len(samples) / RATE
        entry = [line["from"], line["to"], round(now, 2), round(now + length, 2)]
        if words:
            entry.append([round(min(length, max(0.0, start - lead)), 2) for start in words])
        times.append(entry)
        silence = numpy.zeros(int(RATE * PAUSES[line["then"]]), numpy.float32)
        sound += [samples, silence]
        now += length + len(silence) / RATE
    return (numpy.concatenate(sound) if sound else None), times


def save(sound, path):
    # A constant bit rate lets players jump to a time exactly.
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
                    "-af", "loudnorm=I=-17:TP=-1.5:LRA=11", "-ar", str(RATE), "-c:a", "libmp3lame", "-b:a", "40k", path],
                   input=sound.astype("float32").tobytes(), check=True)


def work(machine, machines):
    stop = time.time() + MINUTES * 60
    say, recorded, failed = kokoro(), 0, 0
    # Shared out by name, so that a machine that starts late takes nobody else's articles.
    for article in [article for article in due() if zlib.crc32(article["slug"].encode()) % machines == machine]:
        if time.time() > stop:
            break
        slug, release = article["slug"], article["release"]
        try:
            script = get(f"/api/voice/{slug}/script")
            sound, times = record(script["lines"], say)
            if sound is None:
                continue
            with tempfile.TemporaryDirectory() as folder:
                mp3, listing = f"{folder}/{slug}.mp3", f"{folder}/{slug}.json"
                save(sound, mp3)
                with open(listing, "w") as file:
                    json.dump({"voice": NAME, "text": script["text"], "lines": times}, file, separators=(",", ":"))
                # The list goes last: the player looks for it first.
                gh("release", "upload", release, mp3, "--clobber")
                gh("release", "upload", release, f"{listing}#{label(script)}", "--clobber")
            recorded += 1
            print(f"{slug}: {len(sound) / RATE:.0f} seconds", flush=True)
        except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError) as error:
            failed += 1
            print(f"::warning::{slug}: {getattr(error, 'stderr', None) or error}", flush=True)
    print(f"{recorded} recorded, {failed} failed")
    if failed and failed >= recorded:
        sys.exit(1)


if __name__ == "__main__":
    if sys.argv[1] == "plan":
        plan()
    else:
        work(int(sys.argv[2]), int(sys.argv[3]))
