"""Writes the app's synthesized sounds into assets/sounds. Run: python3 scripts/make-sounds.py

They are made here, so they have no outside source or license.
- turn-tick: a soft wooden tick, about 60 ms, for each of the last 5 seconds of your turn.
- turn-chime: two bell notes rising a fifth, about 0.9 s, when your turn starts.
- checker-hit: a heavy knock, about 0.3 s, when a backgammon checker is hit and sent to the bar.
- checker-place: a soft wooden thud, about 0.13 s, when a backgammon checker lands.
- dice-clack-1 to 3: a dice knock, about 70 ms, each a little higher, for each bounce in the cup.
- dice-roll-1-a to c, dice-roll-2-a to c, dice-roll-many-a to c: dice thrown onto the Yatzy table, about 0.8 s,
  for one die, two dice, and three or more. Each die lands, bounces, tumbles edge over face and rocks to a stop,
  so one die is heard alone, two are heard as two, and more make a full rattle. Three takes of each, picked at random.
The place and clack sounds are the tones the app used to synthesize live, now rendered to files.
"""

import math
import random
import struct
import wave
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"


def write(name: str, samples: list[float]) -> None:
    peak = max(abs(value) for value in samples) or 1.0
    scale = 0.89 / peak
    with wave.open(str(OUT / name), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(b"".join(struct.pack("<h", int(value * scale * 32767)) for value in samples))


def tick() -> list[float]:
    random.seed(7)
    length = int(RATE * 0.06)
    out = []
    low = 0.0
    for index in range(length):
        time = index / RATE
        body = math.sin(2 * math.pi * 1250 * time) * math.exp(-time / 0.012)
        knock = math.sin(2 * math.pi * 620 * time) * math.exp(-time / 0.02) * 0.5
        # A little filtered noise at the start makes it a tap rather than a beep.
        low += (random.uniform(-1, 1) - low) * 0.35
        click = low * math.exp(-time / 0.003) * 0.6
        attack = min(1.0, index / (RATE * 0.0008))
        out.append((body + knock + click) * attack)
    return out


def bell(frequency: float, time: float) -> float:
    partials = ((1.0, 1.0, 0.9), (2.0, 0.35, 0.5), (3.01, 0.15, 0.3), (4.2, 0.06, 0.18))
    return sum(
        gain * math.sin(2 * math.pi * frequency * ratio * time) * math.exp(-time / decay)
        for ratio, gain, decay in partials
    )


def chime() -> list[float]:
    length = int(RATE * 0.95)
    second = 0.13
    out = []
    for index in range(length):
        time = index / RATE
        attack = min(1.0, index / (RATE * 0.004))
        value = bell(784.0, time) * attack
        if time >= second:
            later = time - second
            value += 0.9 * bell(1174.7, later) * min(1.0, later / 0.004)
        fade = min(1.0, (length - index) / (RATE * 0.08))
        out.append(value * fade)
    return out


def hit() -> list[float]:
    """Heavier than the checker place sound: a low thump, a wooden knock and a short rattle."""
    random.seed(11)
    length = int(RATE * 0.3)
    out = []
    low = 0.0
    for index in range(length):
        time = index / RATE
        # The thump drops in pitch as it dies away, like a checker slammed onto wood.
        thump_freq = 70 + 90 * math.exp(-time / 0.03)
        thump = math.sin(2 * math.pi * thump_freq * time) * math.exp(-time / 0.08)
        knock = math.sin(2 * math.pi * 410 * time) * math.exp(-time / 0.025) * 0.7
        knock += math.sin(2 * math.pi * 860 * time) * math.exp(-time / 0.012) * 0.35
        low += (random.uniform(-1, 1) - low) * 0.25
        rattle = low * math.exp(-time / 0.006) * 0.9
        # A second, softer knock as the checker settles.
        later = time - 0.055
        settle = math.sin(2 * math.pi * 520 * later) * math.exp(-later / 0.018) * 0.3 if later > 0 else 0.0
        attack = min(1.0, index / (RATE * 0.0015))
        out.append((thump + knock + rattle + settle) * attack)
    return out


def bandpass(samples: list[float], center: float, q: float) -> list[float]:
    """A plain biquad band-pass filter (constant peak gain)."""
    omega = 2 * math.pi * center / RATE
    alpha = math.sin(omega) / (2 * q)
    b0, b1, b2 = alpha, 0.0, -alpha
    a0, a1, a2 = 1 + alpha, -2 * math.cos(omega), 1 - alpha
    out = []
    x1 = x2 = y1 = y2 = 0.0
    for x in samples:
        y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0
        out.append(y)
        x2, x1, y2, y1 = x1, x, y1, y
    return out


def sweep_phase(start: float, end: float, glide: float, time: float) -> float:
    """Phase of a tone gliding exponentially from start to end Hz over `glide` seconds."""
    if time <= glide:
        ratio = end / start
        return 2 * math.pi * start * glide * (ratio ** (time / glide) - 1) / math.log(ratio)
    return sweep_phase(start, end, glide, glide) + 2 * math.pi * end * (time - glide)


def envelope(time: float, peak_at: float, end_at: float) -> float:
    """Exponential rise to 1 and fall to silence, like Web Audio's exponential ramps."""
    floor = 0.0001
    if time < peak_at:
        return floor * (1 / floor) ** (time / peak_at)
    if time < end_at:
        return (floor) ** ((time - peak_at) / (end_at - peak_at))
    return 0.0


def place() -> list[float]:
    length = int(RATE * 0.13)
    return [
        math.sin(sweep_phase(200, 70, 0.09, index / RATE)) * envelope(index / RATE, 0.008, 0.12)
        for index in range(length)
    ]


def triangle(phase: float) -> float:
    return 2 / math.pi * math.asin(math.sin(phase))


def clack(start: float, seed: int) -> list[float]:
    random.seed(seed)
    length = int(RATE * 0.08)
    tone = [triangle(sweep_phase(start, 70, 0.06, index / RATE)) for index in range(length)]
    tone = bandpass(tone, 900, 1.0)
    out = []
    for index, value in enumerate(tone):
        time = index / RATE
        body = value * envelope(time, 0.004, 0.07) * 0.32
        noise = 0.0
        if time < 0.04:
            noise = random.uniform(-1, 1) * (1 - time / 0.04) * 0.18 * envelope(time, 0.0001, 0.04)
        out.append(body + noise)
    return out


# ---- Dice thrown onto the table ----
#
# Every knock is a modal sound: a short contact excites the die's own ringing (small plastic: bright, quick
# to die away) and the table's (wood under felt: low and soft). A harder knock is shorter, so it rings the
# higher modes more. Between knocks a quiet scrape follows the die across the felt.

DIE_MODES = ((2850, 0.9, 0.006), (4150, 0.7, 0.0045), (5350, 0.5, 0.0035), (6900, 0.32, 0.0028), (8600, 0.18, 0.002))
TABLE_MODES = ((165, 0.55, 0.03), (410, 0.5, 0.022), (780, 0.36, 0.016), (1350, 0.22, 0.01))


def knock(out: list[float], at: float, amp: float, pitch: float, table: float, hard: float) -> None:
    """Adds one knock to `out`: `pitch` scales the die's modes, `table` how much the table rings with it."""
    start = int(at * RATE)
    length = int(RATE * 0.06)
    jitter = [random.uniform(0.95, 1.05) for _ in DIE_MODES]
    phases = [random.uniform(0, 2 * math.pi) for _ in DIE_MODES]
    for index in range(length):
        where = start + index
        if where >= len(out):
            break
        time = index / RATE
        attack = min(1.0, time / 0.0004)
        value = 0.0
        for (freq, gain, decay), wobble, phase in zip(DIE_MODES, jitter, phases):
            # Softer knocks lose the top modes, so a settling die sounds duller than its first landing.
            bright = hard ** (freq / 4000)
            value += gain * bright * math.sin(2 * math.pi * freq * pitch * wobble * time + phase) * math.exp(-time / decay)
        for freq, gain, decay in TABLE_MODES:
            value += table * gain * math.sin(2 * math.pi * freq * time) * math.exp(-time / decay)
        if time < 0.0015:
            value += random.uniform(-1, 1) * 0.5 * hard * (1 - time / 0.0015)
        out[where] += amp * attack * value


def scrape(out: list[float], start: float, end: float, amp: float) -> None:
    """A quiet hiss of the die sliding on felt, fading as it slows, with the beat of its edges."""
    low = band = 0.0
    first, last = int(start * RATE), min(len(out), int(end * RATE))
    for where in range(first, last):
        progress = (where - first) / max(1, last - first)
        # A two-pole band around 1.5 kHz keeps it soft, felt rather than sand.
        low += (random.uniform(-1, 1) - low) * 0.45
        band += (low - band) * 0.18
        hiss = low - band
        beat = 0.6 + 0.4 * math.sin(2 * math.pi * 22 * (where / RATE))
        out[where] += amp * hiss * beat * (1 - progress) ** 1.6 * min(1.0, progress * 12)


def one_die(out: list[float], at: float, power: float, pitch: float) -> None:
    """A die from its landing to rest: a hard landing, a bounce or two, a tumble, then a short rocking stop."""
    time = at
    amp = power
    knock(out, time, amp, pitch, 0.9, 1.0)
    # Bounces: each lower, so each comes sooner.
    gap = random.uniform(0.075, 0.095)
    for _ in range(2):
        time += gap
        amp *= 0.55
        knock(out, time, amp, pitch, 0.7, 0.8)
        gap *= 0.55
    # Tumbling edge over face: a light edge tick, then the face slapping down.
    rolls = random.randint(3, 4)
    step = random.uniform(0.07, 0.085)
    scrape(out, time, time + rolls * step * 1.35, 0.05 * power)
    for _ in range(rolls):
        time += step
        amp *= 0.78
        knock(out, time, amp * 0.45, pitch * 1.04, 0.25, 0.55)
        knock(out, time + random.uniform(0.007, 0.013), amp, pitch, 0.6, 0.65)
        step *= random.uniform(1.12, 1.25)
    # Rocking to rest: quicker and softer each time.
    rock = random.uniform(0.05, 0.06)
    for _ in range(3):
        time += rock
        amp *= 0.55
        knock(out, time, amp, pitch, 0.5, 0.35)
        rock *= 0.62


def room(samples: list[float]) -> list[float]:
    """A small, soft room around the table, so the knocks blend into one roll instead of sitting dry."""
    combs = ((1031, 0.42), (1277, 0.4), (1423, 0.38), (1601, 0.36))
    wet = [0.0] * len(samples)
    for delay, feedback in combs:
        line = [0.0] * delay
        damp = 0.0
        for index, value in enumerate(samples):
            slot = index % delay
            echo = line[slot]
            damp += (echo - damp) * 0.35
            line[slot] = value + damp * feedback
            wet[index] += echo * 0.25
    return [dry + 0.22 * w for dry, w in zip(samples, wet)]


def master(samples: list[float]) -> list[float]:
    """Takes the edge off the top, rounds the peaks and fades the tail."""
    out = []
    smooth = 0.0
    length = len(samples)
    for index, value in enumerate(samples):
        smooth += (value - smooth) * 0.7
        fade = min(1.0, (length - index) / (RATE * 0.06))
        out.append(math.tanh(smooth * 1.3) * fade)
    return out


def dice_roll(count: int, seed: int) -> list[float]:
    random.seed(seed)
    out = [0.0] * int(RATE * 0.85)
    if count == 1:
        one_die(out, 0.004, 1.0, random.uniform(0.97, 1.03))
    elif count == 2:
        # Far enough apart that the ear hears two landings, close enough to be one throw.
        second = random.uniform(0.045, 0.065)
        one_die(out, 0.004, 1.0, 0.97)
        one_die(out, 0.004 + second, 0.85, 1.06)
        # The two meet once, a bright plastic click.
        knock(out, 0.004 + second + random.uniform(0.1, 0.16), 0.35, 1.25, 0.05, 0.9)
    else:
        # A handful of five: they land together, crowd into each other, and settle one by one.
        for number in range(5):
            one_die(out, 0.004 + random.uniform(0, 0.07), random.uniform(0.6, 0.85), 0.92 + number * 0.04)
        for _ in range(5):
            knock(out, random.uniform(0.03, 0.32), random.uniform(0.2, 0.35), random.uniform(1.15, 1.35), 0.05, 0.9)
    return master(room(out))


write("turn-tick.wav", tick())
write("turn-chime.wav", chime())
write("checker-hit.wav", hit())
write("checker-place.wav", place())
for number, (start, seed) in enumerate(((280, 21), (420, 22), (560, 23)), start=1):
    write(f"dice-clack-{number}.wav", clack(start, seed))
for label, count, seeds in (("1", 1, (31, 32, 33)), ("2", 2, (41, 42, 43)), ("many", 5, (51, 52, 53))):
    for take, seed in zip("abc", seeds):
        write(f"dice-roll-{label}-{take}.wav", dice_roll(count, seed))
print("Wrote the turn, checker and dice sounds to", OUT)
