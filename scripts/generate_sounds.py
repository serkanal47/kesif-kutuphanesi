#!/usr/bin/env python3
"""
Studio-grade 44.1 kHz STEREO acoustic music & UI SFX synthesizer for Keşif Kütüphanesi.

Design principles (solving hum/wind/vonlama completely):
  - ZERO white-noise beds (eliminates wind/static hiss)
  - ZERO continuous LFO sine-wave drones (eliminates 'vonlama' hum)
  - Pure acoustic physical-modeling & warm struck instruments:
      * Karplus-Strong plucked acoustic guitar / harp / oud / ukulele
      * Warm wooden marimba & kalimba
      * Delicate music-box celesta & soft chimes
      * Soft felt piano / Rhodes chords (struck gently with natural decay & breathing room)
      * Expressive soft wooden flute melodies
  - 4-chord musical progressions (12.0s seamless loops) with natural stereo room reverb
    wrapped seamlessly across the loop boundary (zero clicks!)
  - 44.1 kHz Stereo + 96 kbps AAC encoding + clean 130 Hz high-pass / 7 kHz low-pass EQ
    for crystal-clear, cozy playback on iPhone speakers.
"""
import math
import os
import random
import struct
import subprocess
import tempfile
import wave

REPO = "/home/antigravity/kesif-kutuphanesi"
SFX_DIR = os.path.join(REPO, "assets/sounds/sfx")
AMB_DIR = os.path.join(REPO, "assets/sounds/ambient")
os.makedirs(SFX_DIR, exist_ok=True)
os.makedirs(AMB_DIR, exist_ok=True)

SR = 44100


def midi_to_hz(m: float) -> float:
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def clamp(v: float) -> float:
    return -1.0 if v < -1.0 else (1.0 if v > 1.0 else v)


def stereo_pan(pan: float) -> tuple[float, float]:
    # Constant-power pan: -1.0 left .. 0.0 center .. +1.0 right
    angle = (pan + 1.0) * 0.25 * math.pi
    return math.cos(angle), math.sin(angle)


def add_room_reverb_seamless(left: list[float], right: list[float], wet: float = 0.24, is_loop: bool = True):
    """Lightweight multi-tap stereo room reverb that wraps cleanly around loop boundaries."""
    n = len(left)
    taps = [
        (int(0.037 * SR), 0.36, 0.24),
        (int(0.071 * SR), 0.22, 0.34),
        (int(0.118 * SR), 0.28, 0.19),
        (int(0.173 * SR), 0.16, 0.24),
        (int(0.241 * SR), 0.14, 0.12),
    ]
    out_l = list(left)
    out_r = list(right)
    for delay, gl, gr in taps:
        w_l = wet * gl
        w_r = wet * gr
        if is_loop:
            for i in range(n):
                src = (i - delay) % n
                out_l[i] += left[src] * w_l + right[src] * (w_l * 0.35)
                out_r[i] += right[src] * w_r + left[src] * (w_r * 0.35)
        else:
            for i in range(delay, n):
                src = i - delay
                out_l[i] += left[src] * w_l + right[src] * (w_l * 0.35)
                out_r[i] += right[src] * w_r + left[src] * (w_r * 0.35)
    return out_l, out_r


def save_stereo_m4a(left: list[float], right: list[float], out_path: str,
                    target_rms: float = 0.13, bitrate: str = "96k", is_loop: bool = True):
    n = len(left)
    # Remove any tiny DC offset
    mean_l = sum(left) / max(1, n)
    mean_r = sum(right) / max(1, n)
    left = [x - mean_l for x in left]
    right = [x - mean_r for x in right]

    # Measure RMS and normalize gently so every track has consistent, comfortable volume
    sq = sum(x * x for x in left) + sum(y * y for y in right)
    rms = math.sqrt(sq / max(1, 2 * n))
    gain = (target_rms / rms) if rms > 1e-6 else 1.0
    peak = max(max((abs(x) for x in left), default=0.0), max((abs(y) for y in right), default=0.0))
    if peak * gain > 0.85:
        gain = 0.85 / max(peak, 1e-6)

    # Interleaved 16-bit stereo PCM
    pcm = bytearray(n * 4)
    idx = 0
    for i in range(n):
        vl = int(clamp(left[i] * gain) * 32767)
        vr = int(clamp(right[i] * gain) * 32767)
        struct.pack_into("<hh", pcm, idx, vl, vr)
        idx += 4

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        with wave.open(wav_path, "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm)

        # Clean studio mastering EQ: removes sub-bass rumble (<120Hz) & harsh air (>7.5kHz)
        af = "highpass=f=120,lowpass=f=7500" if is_loop else "highpass=f=100,lowpass=f=11000"
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", wav_path,
                "-af", af,
                "-c:a", "aac", "-b:a", bitrate, "-ar", str(SR), "-ac", "2",
                "-movflags", "+faststart",
                out_path,
            ],
            check=True,
        )
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


# ===================== ACOUSTIC INSTRUMENTS =====================

def play_pluck(left: list[float], right: list[float], start_s: float, midi: float,
               dur_s: float = 1.6, amp: float = 0.35, pan: float = 0.0,
               brightness: float = 0.5, damping: float = 0.996, seed: int = 1, wrap: bool = True):
    """Karplus-Strong physical-modeled acoustic plucked string (guitar / harp / oud / ukulele)."""
    freq = midi_to_hz(midi)
    period = max(2, int(round(SR / freq)))
    rng = random.Random(seed + int(start_s * 1000) + int(midi * 10))
    # Smooth warm initial pluck excitation (band-limited, zero harsh click)
    ring = [rng.uniform(-1.0, 1.0) for _ in range(period)]
    # Smooth the excitation buffer to simulate a soft finger/harp pluck
    passes = max(1, int((1.0 - brightness) * 6))
    for _ in range(passes):
        ring = [0.25 * ring[(k - 1) % period] + 0.5 * ring[k] + 0.25 * ring[(k + 1) % period] for k in range(period)]
    # Remove DC from ring
    rm = sum(ring) / period
    ring = [x - rm for x in ring]

    gl, gr = stereo_pan(pan)
    n = int(dur_s * SR)
    i0 = int(start_s * SR)
    blen = len(left)
    att = int(0.004 * SR)
    rel_start = int(n * 0.85)
    rel_len = max(1, n - rel_start)

    pos = 0
    for k in range(n):
        nxt = (pos + 1) % period
        val = ring[pos]
        ring[pos] = damping * (0.5 * (val + ring[nxt]))
        pos = nxt

        env = (k / att) if k < att else 1.0
        if k >= rel_start:
            env *= (n - k) / rel_len
        s = val * amp * env
        idx = (i0 + k) % blen if wrap else (i0 + k)
        if idx < blen:
            left[idx] += s * gl
            right[idx] += s * gr


def play_marimba(left: list[float], right: list[float], start_s: float, midi: float,
                 dur_s: float = 0.65, amp: float = 0.36, pan: float = 0.0, wrap: bool = True):
    """Warm wooden marimba / kalimba bar (1st + 3.98th woody overtone, silky decay)."""
    f = midi_to_hz(midi)
    gl, gr = stereo_pan(pan)
    n = int(dur_s * SR)
    i0 = int(start_s * SR)
    blen = len(left)
    att = max(1, int(0.004 * SR))
    w1 = 2.0 * math.pi * f / SR
    w2 = 2.0 * math.pi * (f * 3.98) / SR
    w3 = 2.0 * math.pi * (f * 2.0) / SR

    for k in range(n):
        t = k / SR
        a = (k / att) if k < att else 1.0
        env1 = a * math.exp(-5.8 * t)
        env2 = a * math.exp(-26.0 * t)
        env3 = a * math.exp(-12.0 * t)
        if k > n * 0.85:
            fade = (n - k) / (n * 0.15)
            env1 *= fade
        s = amp * (env1 * math.sin(w1 * k) + 0.24 * env2 * math.sin(w2 * k) + 0.12 * env3 * math.sin(w3 * k))
        idx = (i0 + k) % blen if wrap else (i0 + k)
        if idx < blen:
            left[idx] += s * gl
            right[idx] += s * gr


def play_celesta(left: list[float], right: list[float], start_s: float, midi: float,
                 dur_s: float = 1.4, amp: float = 0.26, pan: float = 0.0, wrap: bool = True):
    """Delicate music-box celesta / soft bell with sparkling harmonics and silky decay."""
    f = midi_to_hz(midi)
    gl, gr = stereo_pan(pan)
    n = int(dur_s * SR)
    i0 = int(start_s * SR)
    blen = len(left)
    att = max(1, int(0.005 * SR))
    w1 = 2.0 * math.pi * f / SR
    w2 = 2.0 * math.pi * (f * 2.0) / SR
    w3 = 2.0 * math.pi * (f * 3.005) / SR

    for k in range(n):
        t = k / SR
        a = (k / att) if k < att else 1.0
        env1 = a * math.exp(-3.2 * t)
        env2 = a * math.exp(-6.5 * t)
        env3 = a * math.exp(-14.0 * t)
        if k > n * 0.85:
            fade = (n - k) / (n * 0.15)
            env1 *= fade
        s = amp * (env1 * math.sin(w1 * k) + 0.30 * env2 * math.sin(w2 * k) + 0.14 * env3 * math.sin(w3 * k))
        idx = (i0 + k) % blen if wrap else (i0 + k)
        if idx < blen:
            left[idx] += s * gl
            right[idx] += s * gr


def play_felt_piano(left: list[float], right: list[float], start_s: float, midi: float,
                    dur_s: float = 2.6, amp: float = 0.22, pan: float = 0.0, wrap: bool = True):
    """Soft warm felt piano / mellow Rhodes tine (struck softly, breathes and fades — NEVER drones!)."""
    f = midi_to_hz(midi)
    gl, gr = stereo_pan(pan)
    n = int(dur_s * SR)
    i0 = int(start_s * SR)
    blen = len(left)
    att = max(1, int(0.018 * SR))
    w1 = 2.0 * math.pi * f / SR
    w2 = 2.0 * math.pi * (f * 2.0) / SR
    w3 = 2.0 * math.pi * (f * 3.0) / SR

    for k in range(n):
        t = k / SR
        a = (k / att) if k < att else 1.0
        env1 = a * math.exp(-1.55 * t)
        env2 = a * math.exp(-3.8 * t)
        env3 = a * math.exp(-8.5 * t)
        if k > n * 0.82:
            fade = (n - k) / (n * 0.18)
            env1 *= fade
            env2 *= fade
        s = amp * (env1 * math.sin(w1 * k) + 0.28 * env2 * math.sin(w2 * k) + 0.08 * env3 * math.sin(w3 * k))
        idx = (i0 + k) % blen if wrap else (i0 + k)
        if idx < blen:
            left[idx] += s * gl
            right[idx] += s * gr


def play_flute(left: list[float], right: list[float], start_s: float, midi: float,
               dur_s: float = 1.4, amp: float = 0.19, pan: float = 0.0, wrap: bool = True):
    """Pure warm wooden flute / ocarina phrase with gentle vibrato and natural breathing."""
    f = midi_to_hz(midi)
    gl, gr = stereo_pan(pan)
    n = int(dur_s * SR)
    i0 = int(start_s * SR)
    blen = len(left)
    att = max(1, int(0.14 * SR))
    rel = max(1, int(0.24 * SR))
    phase = 0.0

    for k in range(n):
        t = k / SR
        if k < att:
            env = math.sin(0.5 * math.pi * k / att)
        elif k > n - rel:
            env = math.sin(0.5 * math.pi * (n - k) / rel)
        else:
            env = 1.0
        vib = 1.0 + 0.0045 * min(1.0, t * 2.0) * math.sin(2.0 * math.pi * 4.8 * t)
        phase += 2.0 * math.pi * (f * vib) / SR
        s = amp * env * (math.sin(phase) + 0.16 * math.sin(2.0 * phase) + 0.04 * math.sin(3.0 * phase))
        idx = (i0 + k) % blen if wrap else (i0 + k)
        if idx < blen:
            left[idx] += s * gl
            right[idx] += s * gr


def play_chord_strum(left: list[float], right: list[float], start_s: float, midis: list[float],
                     instrument: str = "piano", dur_s: float = 2.6, amp: float = 0.18,
                     strum_s: float = 0.04, pan_spread: float = 0.45):
    m = max(1, len(midis) - 1)
    for idx, note in enumerate(midis):
        pan = -pan_spread + (2.0 * pan_spread * idx / m) if len(midis) > 1 else 0.0
        st = start_s + idx * strum_s
        if instrument == "piano":
            play_felt_piano(left, right, st, note, dur_s, amp / math.sqrt(len(midis)), pan)
        elif instrument == "harp":
            play_pluck(left, right, st, note, dur_s, amp / math.sqrt(len(midis)), pan, brightness=0.55, damping=0.9965, seed=idx + 3)
        elif instrument == "guitar":
            play_pluck(left, right, st, note, dur_s, amp / math.sqrt(len(midis)), pan, brightness=0.45, damping=0.995, seed=idx + 7)
        elif instrument == "celesta":
            play_celesta(left, right, st, note, dur_s, amp / math.sqrt(len(midis)), pan)
        elif instrument == "marimba":
            play_marimba(left, right, st, note, dur_s, amp / math.sqrt(len(midis)), pan)


# ===================== 1. 9 CRISP 44.1kHz STEREO UI SFX =====================
def build_sfx():
    def finish_sfx(dur_s: float, fn, filename: str, target_rms: float = 0.18, wet: float = 0.16):
        n = int(dur_s * SR)
        l, r = [0.0] * n, [0.0] * n
        fn(l, r)
        if wet > 0:
            l, r = add_room_reverb_seamless(l, r, wet=wet, is_loop=False)
        save_stereo_m4a(l, r, os.path.join(SFX_DIR, filename), target_rms=target_rms, bitrate="96k", is_loop=False)

    # 1. tap.m4a — silky soft wooden bubble pop (0.12s)
    def sfx_tap(l, r):
        play_marimba(l, r, 0.0, 76, 0.10, 0.45, 0.0, wrap=False)

    # 2. tab_switch.m4a — warm two-note marimba pop (0.20s)
    def sfx_tab(l, r):
        play_marimba(l, r, 0.0, 72, 0.14, 0.36, -0.2, wrap=False)
        play_marimba(l, r, 0.045, 79, 0.14, 0.34, 0.2, wrap=False)

    # 3. card_flip.m4a — silky crisp acoustic flick + soft bell sparkle (0.28s, ZERO static!)
    def sfx_flip(l, r):
        play_marimba(l, r, 0.0, 67, 0.12, 0.28, -0.35, wrap=False)
        play_pluck(l, r, 0.035, 76, 0.22, 0.30, 0.0, brightness=0.7, damping=0.992, wrap=False)
        play_celesta(l, r, 0.075, 84, 0.19, 0.22, 0.35, wrap=False)

    # 4. card_next.m4a — cheerful light ascending harp pluck (0.32s, ZERO static!)
    def sfx_next(l, r):
        play_pluck(l, r, 0.0, 74, 0.24, 0.30, -0.3, brightness=0.65, damping=0.994, wrap=False)
        play_celesta(l, r, 0.065, 81, 0.24, 0.28, 0.3, wrap=False)

    # 5. category_select.m4a — bright sparkling fifth chime (0.38s)
    def sfx_cat(l, r):
        play_celesta(l, r, 0.0, 72, 0.28, 0.30, -0.25, wrap=False)
        play_celesta(l, r, 0.075, 79, 0.29, 0.34, 0.25, wrap=False)

    # 6. save_sparkle.m4a — magical 5-note stereo harp & celesta arpeggio (0.72s)
    def sfx_save(l, r):
        for idx, (m, pan) in enumerate([(72, -0.5), (76, -0.25), (79, 0.0), (83, 0.25), (84, 0.5)]):
            play_celesta(l, r, idx * 0.07, 0.42 if idx < 4 else 0.55, 0.28, pan, wrap=False) if False else None
            play_celesta(l, r, idx * 0.068, m, 0.38, 0.28, pan, wrap=False)
            play_pluck(l, r, idx * 0.068, m - 12, 0.36, 0.16, -pan * 0.5, brightness=0.6, wrap=False)

    # 7. correct.m4a — joyful bright marimba + celesta major triad (0.55s)
    def sfx_correct(l, r):
        for idx, (m, pan) in enumerate([(74, -0.3), (78, 0.0), (81, 0.3), (86, 0.0)]):
            play_marimba(l, r, idx * 0.065, m, 0.32, 0.30, pan, wrap=False)
            play_celesta(l, r, idx * 0.065, m, 0.36, 0.18, -pan, wrap=False)

    # 8. wrong.m4a — soft friendly cushioned wooden marimba descending two-note (0.38s)
    def sfx_wrong(l, r):
        play_marimba(l, r, 0.0, 65, 0.18, 0.34, -0.15, wrap=False)
        play_marimba(l, r, 0.11, 62, 0.24, 0.32, 0.15, wrap=False)

    # 9. level_up.m4a — celebratory twinkling mini fanfare (1.05s)
    def sfx_level(l, r):
        seq = [(0.0, 72, -0.4), (0.08, 76, -0.2), (0.16, 79, 0.0), (0.25, 84, 0.2), (0.36, 88, 0.4), (0.48, 91, 0.0)]
        for st, m, pan in seq:
            play_celesta(l, r, st, m, 0.50, 0.26, pan, wrap=False)
            play_pluck(l, r, st, m - 12, 0.46, 0.18, -pan * 0.5, brightness=0.65, wrap=False)

    finish_sfx(0.14, sfx_tap, "tap.m4a", 0.16, 0.08)
    finish_sfx(0.22, sfx_tab, "tab_switch.m4a", 0.16, 0.10)
    finish_sfx(0.30, sfx_flip, "card_flip.m4a", 0.16, 0.14)
    finish_sfx(0.34, sfx_next, "card_next.m4a", 0.16, 0.16)
    finish_sfx(0.40, sfx_cat, "category_select.m4a", 0.16, 0.18)
    finish_sfx(0.78, sfx_save, "save_sparkle.m4a", 0.17, 0.22)
    finish_sfx(0.60, sfx_correct, "correct.m4a", 0.17, 0.18)
    finish_sfx(0.40, sfx_wrong, "wrong.m4a", 0.15, 0.12)
    finish_sfx(1.10, sfx_level, "level_up.m4a", 0.18, 0.24)
    print("Generated 9 crisp 44.1 kHz stereo UI SFX files.")


# ===================== 2. 18 DISTINCT MUSICAL CATEGORY THEMES =====================
def build_ambiences():
    DUR = 12.0  # 12.0s = 4 bars x 3.0s each -> rich 4-chord musical journey, zero monotony!
    N = int(DUR * SR)

    def make_theme(cat_id: str, compose_fn, wet: float = 0.26):
        l, r = [0.0] * N, [0.0] * N
        compose_fn(l, r)
        l, r = add_room_reverb_seamless(l, r, wet=wet, is_loop=True)
        save_stereo_m4a(l, r, os.path.join(AMB_DIR, f"{cat_id}.m4a"), target_rms=0.11, bitrate="96k", is_loop=True)

    # Helper to play 4-bar chord progression (each bar = 3.0s)
    def bars_chords(l, r, chords: list[list[int]], inst: str = "piano", dur: float = 2.7, amp: float = 0.24, strum: float = 0.05):
        for b, ch in enumerate(chords):
            play_chord_strum(l, r, b * 3.0, ch, instrument=inst, dur_s=dur, amp=amp, strum_s=strum)

    # 1. hayvanlar — Sunlit woodland acoustic guitar + playful kalimba in G Major
    def t_hayvanlar(l, r):
        bars_chords(l, r, [[55, 59, 62, 67], [52, 55, 59, 64], [48, 55, 60, 64], [50, 57, 62, 66]], "guitar", 2.6, 0.24, 0.045)
        mel = [(0.5, 74), (1.0, 79), (1.5, 78), (2.25, 74),
               (3.5, 76), (4.0, 79), (4.75, 76), (5.25, 74),
               (6.5, 72), (7.0, 76), (7.5, 79), (8.25, 76),
               (9.5, 74), (10.25, 78), (11.0, 74)]
        for st, m in mel:
            play_marimba(l, r, st, m, 0.55, 0.22, math.sin(st) * 0.45)

    # 2. doga — Sparkling peaceful acoustic harp + soft felt piano in F Lydian (NO white noise!)
    def t_doga(l, r):
        bars_chords(l, r, [[53, 60, 65, 69], [55, 62, 67, 71], [57, 64, 69, 72], [53, 60, 64, 69]], "piano", 2.8, 0.22, 0.08)
        harp = [65, 69, 72, 76, 72, 69, 67, 71, 74, 79, 74, 71,
                69, 72, 76, 81, 76, 72, 65, 69, 72, 76, 72, 69]
        for i, m in enumerate(harp):
            play_pluck(l, r, i * 0.5 + 0.1, m, 1.3, 0.15, -0.5 + (i % 6) * 0.2, brightness=0.58, damping=0.9965, seed=i)

    # 3. uzay — Dreamy starry celesta & soft harmonic bells in D minor9 / Fmaj7 (NO droning hum!)
    def t_uzay(l, r):
        bars_chords(l, r, [[50, 57, 60, 64], [53, 60, 64, 69], [48, 55, 59, 64], [55, 62, 65, 69]], "piano", 2.9, 0.20, 0.12)
        stars = [(0.4, 81), (1.3, 88), (2.2, 84), (3.6, 86), (4.8, 81), (5.6, 91),
                 (6.5, 84), (7.7, 88), (8.6, 79), (9.5, 86), (10.6, 81), (11.3, 84)]
        for st, m in stars:
            play_celesta(l, r, st, m, 1.9, 0.17, math.cos(st * 1.3) * 0.65)

    # 4. archaeology — Ancient Anatolian plucked oud + warm wooden flute in D Hijaz/Dorian
    def t_archaeology(l, r):
        bars_chords(l, r, [[50, 57, 62], [51, 58, 63], [50, 57, 62], [48, 55, 60]], "guitar", 2.5, 0.23, 0.06)
        oud = [(0.5, 62), (1.0, 63), (1.5, 66), (2.0, 67), (3.5, 66), (4.25, 63), (5.0, 62),
               (6.5, 69), (7.25, 67), (8.0, 66), (9.5, 63), (10.25, 62), (11.0, 57)]
        for st, m in oud:
            play_pluck(l, r, st, m, 1.1, 0.20, -0.35, brightness=0.42, damping=0.9945, seed=int(st * 10))
        flute = [(1.2, 74, 1.4), (4.0, 75, 1.3), (7.0, 78, 1.6), (9.8, 74, 1.7)]
        for st, m, d in flute:
            play_flute(l, r, st, m, d, 0.15, 0.35)

    # 5. legenderis — Enchanted fairytale 3/4 waltz harp & music box in C Major
    def t_legenderis(l, r):
        bars_chords(l, r, [[48, 55, 60, 64], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], "harp", 2.7, 0.24, 0.07)
        waltz = [(0.5, 76), (1.0, 79), (1.5, 84), (2.5, 83),
                 (3.5, 81), (4.0, 79), (4.5, 76), (5.5, 72),
                 (6.5, 77), (7.0, 81), (7.5, 84), (8.5, 81),
                 (9.5, 79), (10.0, 74), (10.5, 79), (11.5, 76)]
        for st, m in waltz:
            play_celesta(l, r, st, m, 1.2, 0.19, math.sin(st * 0.9) * 0.5)

    # 6. bilim_teknoloji — Clean curious lo-fi electric piano + crystal kalimba in C Lydian
    def t_bilim(l, r):
        bars_chords(l, r, [[48, 55, 59, 64], [50, 57, 62, 66], [52, 59, 62, 67], [50, 57, 60, 66]], "piano", 2.6, 0.22, 0.04)
        seq = [72, 76, 78, 79, 76, 72, 74, 78, 81, 78, 74, 71,
               76, 79, 83, 79, 76, 74, 78, 81, 79, 78, 74, 72]
        for i, m in enumerate(seq):
            play_marimba(l, r, i * 0.5 + 0.125, m, 0.45, 0.18, -0.45 if i % 2 == 0 else 0.45)

    # 7. vucudumuz — Warm caring felt piano lullaby + gentle soft wooden pulse in Bb Major
    def t_vucudumuz(l, r):
        bars_chords(l, r, [[46, 53, 58, 62], [51, 55, 58, 63], [48, 55, 60, 63], [53, 57, 60, 65]], "piano", 2.8, 0.25, 0.06)
        mel = [(0.75, 70, 1.3), (2.25, 74, 1.2), (3.75, 75, 1.4), (5.25, 74, 1.1),
               (6.75, 72, 1.4), (8.25, 70, 1.2), (9.75, 69, 1.4), (11.0, 70, 1.1)]
        for st, m, d in mel:
            play_flute(l, r, st, m, d, 0.14, 0.2)
            play_celesta(l, r, st, m + 12, 0.9, 0.10, -0.3)

    # 8. duygular — Tender heartwarming music-box celesta + soft felt piano in C Major
    def t_duygular(l, r):
        bars_chords(l, r, [[48, 55, 60, 64], [55, 59, 62, 67], [57, 60, 64, 69], [53, 57, 60, 65]], "piano", 2.8, 0.23, 0.07)
        box = [(0.4, 76), (1.1, 79), (1.8, 84), (2.4, 83),
               (3.4, 79), (4.1, 74), (4.8, 79), (5.4, 76),
               (6.4, 72), (7.1, 76), (7.8, 81), (8.4, 79),
               (9.4, 77), (10.1, 76), (10.8, 74), (11.4, 72)]
        for st, m in box:
            play_celesta(l, r, st, m, 1.35, 0.19, math.sin(st) * 0.45)

    # 9. sanat_kultur — Graceful studio acoustic guitar + classical harp duet in G Major
    def t_sanat(l, r):
        bars_chords(l, r, [[55, 62, 67, 71], [54, 62, 66, 69], [52, 59, 64, 67], [50, 57, 62, 66]], "guitar", 2.6, 0.23, 0.06)
        arp = [(0.3, 74), (0.8, 79), (1.3, 83), (2.0, 79), (2.5, 78),
               (3.3, 74), (3.8, 78), (4.3, 81), (5.0, 78), (5.5, 76),
               (6.3, 71), (6.8, 76), (7.3, 79), (8.0, 76), (8.5, 74),
               (9.3, 69), (9.8, 74), (10.3, 78), (11.0, 74), (11.5, 71)]
        for st, m in arp:
            play_pluck(l, r, st, m, 1.3, 0.17, 0.35, brightness=0.58, damping=0.996, seed=int(st * 20))

    # 10. spor — Joyful light upbeat marimba groove in F Major
    def t_spor(l, r):
        bars_chords(l, r, [[53, 57, 60], [55, 58, 62], [57, 60, 65], [55, 60, 64]], "marimba", 0.7, 0.24, 0.02)
        pat = [65, 69, 72, 69, 74, 72, 69, 72, 77, 74, 72, 69, 70, 74, 72, 69,
               69, 72, 77, 72, 76, 72, 69, 67]
        for i, m in enumerate(pat):
            play_marimba(l, r, i * 0.5 + 0.08, m, 0.42, 0.23, -0.35 if i % 2 == 0 else 0.35)
        for b in range(8):
            play_pluck(l, r, b * 1.5, [53, 53, 55, 55, 57, 57, 55, 52][b], 0.9, 0.18, 0.0, brightness=0.35, damping=0.993, seed=b)

    # 11. tasitlar — Cheerful adventure ukulele + playful marimba in C Major
    def t_tasitlar(l, r):
        chords = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]]
        for b, ch in enumerate(chords):
            for beat in [0.0, 0.75, 1.5, 2.25]:
                play_chord_strum(l, r, b * 3.0 + beat, ch, "guitar", 0.65, 0.17 if beat in (0.0, 1.5) else 0.11, 0.02, 0.3)
        mel = [(0.35, 76), (1.1, 79), (1.85, 84), (3.35, 81), (4.1, 79), (4.85, 76),
               (6.35, 77), (7.1, 81), (7.85, 79), (9.35, 74), (10.1, 79), (10.85, 76)]
        for st, m in mel:
            play_marimba(l, r, st, m, 0.45, 0.20, 0.3)

    # 12. yapilar — Elegant sunlit architectural Rhodes electric piano + soft chimes in Eb Major
    def t_yapilar(l, r):
        bars_chords(l, r, [[51, 58, 63, 67], [56, 60, 63, 68], [53, 56, 60, 65], [58, 62, 65, 70]], "piano", 2.8, 0.24, 0.07)
        chimes = [(0.6, 79), (1.8, 82), (3.6, 80), (4.8, 79), (6.6, 77), (7.8, 80), (9.6, 79), (10.8, 75)]
        for st, m in chimes:
            play_celesta(l, r, st, m, 1.6, 0.16, -0.4 if st % 2 < 1 else 0.4)

    # 13. meyveler — Bright cheerful sunlit orchard marimba & celesta in D Major
    def t_meyveler(l, r):
        bars_chords(l, r, [[50, 57, 62, 66], [55, 59, 62, 67], [57, 61, 64, 69], [50, 57, 62, 66]], "guitar", 2.4, 0.20, 0.04)
        mel = [(0.3, 74), (0.8, 78), (1.3, 81), (2.0, 78), (2.5, 76),
               (3.3, 79), (3.8, 83), (4.3, 81), (5.0, 79), (5.5, 78),
               (6.3, 76), (6.8, 81), (7.3, 85), (8.0, 81), (8.5, 79),
               (9.3, 78), (9.8, 74), (10.4, 78), (11.1, 74)]
        for st, m in mel:
            play_marimba(l, r, st, m, 0.48, 0.21, math.sin(st * 1.4) * 0.4)
            if int(st * 10) % 2 == 0:
                play_celesta(l, r, st, m + 12, 0.65, 0.09, -math.sin(st * 1.4) * 0.4)

    # 14. sebzeler — Fresh morning garden plucked guitar + crisp wooden kalimba in A Major
    def t_sebzeler(l, r):
        bars_chords(l, r, [[57, 61, 64, 69], [50, 57, 62, 66], [52, 56, 59, 64], [57, 61, 64, 69]], "guitar", 2.5, 0.22, 0.05)
        kal = [(0.4, 73), (1.0, 76), (1.6, 81), (2.2, 76),
               (3.4, 74), (4.0, 78), (4.6, 81), (5.2, 78),
               (6.4, 76), (7.0, 80), (7.6, 83), (8.2, 80),
               (9.4, 76), (10.0, 73), (10.6, 76), (11.2, 81)]
        for st, m in kal:
            play_marimba(l, r, st, m, 0.55, 0.20, -0.35 if st % 1.2 < 0.6 else 0.35)

    # 15. tarim_bitkiler — Golden Anatolian countryside acoustic folk strings + warm flute in G Major
    def t_tarim(l, r):
        bars_chords(l, r, [[55, 62, 67], [48, 55, 60], [50, 57, 62], [52, 59, 64]], "guitar", 2.6, 0.24, 0.055)
        fl = [(0.6, 74, 1.5), (2.2, 76, 1.1), (3.6, 79, 1.6), (5.4, 76, 1.1),
              (6.6, 74, 1.4), (8.2, 71, 1.2), (9.6, 74, 1.8)]
        for st, m, d in fl:
            play_flute(l, r, st, m, d, 0.16, 0.3)

    # 16. gida_besin — Cozy warm kitchen felt piano + light pizzicato plucks in F Major
    def t_gida(l, r):
        bars_chords(l, r, [[53, 57, 60, 65], [50, 53, 57, 62], [46, 53, 58, 62], [48, 55, 60, 64]], "piano", 2.6, 0.23, 0.05)
        plk = [(0.5, 72), (1.0, 77), (1.75, 76), (2.25, 72),
               (3.5, 74), (4.0, 77), (4.75, 74), (5.25, 69),
               (6.5, 70), (7.0, 74), (7.75, 77), (8.25, 74),
               (9.5, 72), (10.25, 76), (11.0, 72)]
        for st, m in plk:
            play_pluck(l, r, st, m, 0.9, 0.18, math.cos(st) * 0.4, brightness=0.55, damping=0.994, seed=int(st * 15))

    # 17. esyalar — Cozy warm home Rhodes piano + gentle marimba in C Major (NO sharp clock beeps!)
    def t_esyalar(l, r):
        bars_chords(l, r, [[48, 55, 59, 64], [53, 57, 60, 64], [50, 57, 60, 65], [55, 59, 62, 65]], "piano", 2.7, 0.24, 0.06)
        mel = [(0.6, 76), (1.4, 72), (2.2, 74), (3.6, 76), (4.4, 79), (5.2, 76),
               (6.6, 77), (7.4, 74), (8.2, 72), (9.6, 74), (10.4, 79), (11.2, 76)]
        for st, m in mel:
            play_marimba(l, r, st, m, 0.52, 0.18, -0.3 if st % 1.6 < 0.8 else 0.3)

    # 18. meslekler — Inspiring friendly workshop ukulele + xylophone groove in G Major
    def t_meslekler(l, r):
        bars_chords(l, r, [[55, 59, 62, 67], [48, 52, 55, 60], [50, 54, 57, 62], [55, 59, 62, 67]], "guitar", 2.3, 0.22, 0.035)
        mel = [(0.25, 79), (0.75, 74), (1.25, 76), (1.75, 79), (2.5, 83),
               (3.25, 81), (3.75, 79), (4.25, 76), (5.0, 72), (5.5, 76),
               (6.25, 78), (6.75, 81), (7.25, 78), (8.0, 74), (8.5, 78),
               (9.25, 79), (9.75, 83), (10.5, 79), (11.25, 74)]
        for st, m in mel:
            play_marimba(l, r, st, m, 0.42, 0.20, math.sin(st * 1.6) * 0.45)

    themes = [
        ("hayvanlar", t_hayvanlar, 0.24),
        ("doga", t_doga, 0.30),
        ("uzay", t_uzay, 0.36),
        ("archaeology", t_archaeology, 0.30),
        ("legenderis", t_legenderis, 0.32),
        ("bilim_teknoloji", t_bilim, 0.24),
        ("vucudumuz", t_vucudumuz, 0.28),
        ("duygular", t_duygular, 0.32),
        ("sanat_kultur", t_sanat, 0.28),
        ("spor", t_spor, 0.18),
        ("tasitlar", t_tasitlar, 0.20),
        ("yapilar", t_yapilar, 0.30),
        ("meyveler", t_meyveler, 0.22),
        ("sebzeler", t_sebzeler, 0.22),
        ("tarim_bitkiler", t_tarim, 0.28),
        ("gida_besin", t_gida, 0.24),
        ("esyalar", t_esyalar, 0.24),
        ("meslekler", t_meslekler, 0.20),
    ]
    for cid, fn, wet in themes:
        make_theme(cid, fn, wet=wet)
        print(f"  ✓ {cid}.m4a", flush=True)
    print(f"Generated all {len(themes)} crystal-clear 44.1 kHz stereo musical category themes.")


if __name__ == "__main__":
    build_sfx()
    build_ambiences()
    total = 0
    for d in (SFX_DIR, AMB_DIR):
        for fn in os.listdir(d):
            total += os.path.getsize(os.path.join(d, fn))
    print(f"Total clean stereo audio library: {total / 1024:.1f} KB ({total / 1024 / 1024:.2f} MB)")
