#!/usr/bin/env python3
"""
Procedural studio-quality sound synthesizer for Keşif Kütüphanesi.
Generates:
  - 9 tactile, warm, kid-friendly UI sound effects (assets/sounds/sfx/*.m4a)
  - 18 distinct, seamless-looping category ambient soundscapes (assets/sounds/ambient/*.m4a)
Uses pure Python DSP (additive/FM synthesis, resonant filtering, ADSR envelopes,
crossfade loop wrapping) + ffmpeg AAC encoding for ultra-compact, crystal-clear iOS playback.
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

SR = 22050  # 22.05 kHz is crisp, warm, and keeps files tiny


def clamp(v: float) -> float:
    return -1.0 if v < -1.0 else (1.0 if v > 1.0 else v)


def save_m4a(samples: list[float], out_path: str, bitrate: str = "48k"):
    # Normalize softly to avoid clipping while preserving warm headroom
    peak = max((abs(s) for s in samples), default=1.0)
    scale = 0.86 / peak if peak > 0.86 else 1.0
    pcm = bytearray()
    for s in samples:
        val = int(clamp(s * scale) * 32767)
        pcm.extend(struct.pack("<h", val))

    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tf:
        wav_path = tf.name
    try:
        with wave.open(wav_path, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm)
        subprocess.run(
            [
                "ffmpeg", "-y", "-loglevel", "error",
                "-i", wav_path,
                "-c:a", "aac", "-b:a", bitrate, "-movflags", "+faststart",
                out_path,
            ],
            check=True,
        )
    finally:
        if os.path.exists(wav_path):
            os.remove(wav_path)


def lowpass(samples: list[float], alpha: float) -> list[float]:
    out = [0.0] * len(samples)
    y = 0.0
    for i, x in enumerate(samples):
        y += alpha * (x - y)
        out[i] = y
    return out


def bandpass_noise(n: int, lp_a: float, hp_a: float, seed: int = 1) -> list[float]:
    rng = random.Random(seed)
    raw = [rng.uniform(-1.0, 1.0) for _ in range(n)]
    lp = lowpass(raw, lp_a)
    lp2 = lowpass(lp, hp_a)
    return [a - b for a, b in zip(lp, lp2)]


def add_tone(buf: list[float], start_s: float, dur_s: float, freq: float, amp: float = 0.4,
             harmonics: tuple[tuple[float, float], ...] = ((1.0, 1.0), (2.0, 0.25), (3.0, 0.08)),
             attack_s: float = 0.01, decay_rate: float = 6.0, vibrato_hz: float = 0.0, vibrato_depth: float = 0.0):
    i0 = int(start_s * SR)
    n = int(dur_s * SR)
    att = max(1, int(attack_s * SR))
    buf_len = len(buf)
    for k in range(n):
        idx = (i0 + k) % buf_len
        t = k / SR
        env = (k / att) if k < att else math.exp(-decay_rate * (t - attack_s))
        # Smooth tail fade-out on last 10%
        if k > n * 0.88:
            env *= max(0.0, (n - k) / (n * 0.12))
        f = freq * (1.0 + vibrato_depth * math.sin(2 * math.pi * vibrato_hz * t)) if vibrato_hz > 0 else freq
        val = 0.0
        for mult, h_amp in harmonics:
            val += h_amp * math.sin(2 * math.pi * f * mult * t)
        buf[idx] += amp * env * val


def add_pad_chord(buf: list[float], freqs: list[float], amp: float = 0.14, lfo_hz: float = 0.25):
    n = len(buf)
    dur = n / SR
    # Quantize LFO frequency to exact integer cycles over loop duration for 100% seamless looping!
    lfo_cycles = max(1, round(lfo_hz * dur))
    for fi, f in enumerate(freqs):
        # Quantize carrier slightly to integer cycles over dur so phase wraps identically at t=0 and t=dur!
        f_q = round(f * dur) / dur
        f2_q = round((f * 2.0) * dur) / dur
        phase_off = fi * 0.8
        for i in range(n):
            t = i / SR
            lfo = 0.72 + 0.28 * math.sin(2 * math.pi * lfo_cycles * t / dur + phase_off)
            s = math.sin(2 * math.pi * f_q * t) + 0.22 * math.sin(2 * math.pi * f2_q * t + 0.5)
            buf[i] += amp * lfo * s / max(1, len(freqs) * 0.7)


def add_bird_chirp(buf: list[float], start_s: float, base_hz: float, sweep_hz: float, dur_s: float = 0.16, amp: float = 0.15):
    i0 = int(start_s * SR)
    n = int(dur_s * SR)
    blen = len(buf)
    phase = 0.0
    for k in range(n):
        t = k / n
        env = math.sin(math.pi * t) ** 1.4
        inst_f = base_hz + sweep_hz * math.sin(math.pi * t * 1.6)
        phase += 2 * math.pi * inst_f / SR
        buf[(i0 + k) % blen] += amp * env * (math.sin(phase) + 0.18 * math.sin(2 * phase))


def seamless_noise_bed(n: int, lp_a: float, hp_a: float, amp: float, seed: int, swell_cycles: int = 2) -> list[float]:
    # Generate extra 1s for crossfade overlap so loop boundary is 100% click-free
    xf = int(1.0 * SR)
    raw = bandpass_noise(n + xf, lp_a, hp_a, seed)
    out = [0.0] * n
    for i in range(n):
        if i < xf:
            w = i / xf
            s = raw[i] * w + raw[n + i] * (1.0 - w)
        else:
            s = raw[i]
        swell = 0.75 + 0.25 * math.sin(2 * math.pi * swell_cycles * i / n)
        out[i] = s * amp * swell
    return out


# ===================== 1. UI SOUND EFFECTS (9) =====================
def build_sfx():
    # 1. tap.m4a — subtle soft wooden bubble pop (0.09s)
    n = int(0.09 * SR)
    buf = [0.0] * n
    phase = 0.0
    for i in range(n):
        t = i / SR
        f = 580 + 260 * math.exp(-t * 45)
        phase += 2 * math.pi * f / SR
        env = math.exp(-t * 48) * min(1.0, i / 40.0)
        buf[i] = 0.45 * env * math.sin(phase)
    save_m4a(buf, os.path.join(SFX_DIR, "tap.m4a"), "48k")

    # 2. tab_switch.m4a — warm marimba pop (0.15s)
    n = int(0.15 * SR)
    buf = [0.0] * n
    add_tone(buf, 0.0, 0.13, 523.25, 0.38, ((1.0, 1.0), (2.0, 0.22)), 0.004, 24.0)
    add_tone(buf, 0.035, 0.11, 659.25, 0.30, ((1.0, 1.0), (2.0, 0.18)), 0.004, 22.0)
    save_m4a(buf, os.path.join(SFX_DIR, "tab_switch.m4a"), "48k")

    # 3. card_flip.m4a — crisp papery whoosh + soft woody click (0.24s)
    n = int(0.24 * SR)
    noise = bandpass_noise(n, 0.35, 0.06, seed=11)
    buf = [0.0] * n
    for i in range(n):
        t = i / n
        whoosh_env = math.sin(math.pi * t) ** 1.8 * math.exp(-t * 2.2)
        buf[i] += 0.42 * whoosh_env * noise[i]
    add_tone(buf, 0.05, 0.16, 440.0, 0.22, ((1.0, 1.0), (2.0, 0.3)), 0.005, 22.0)
    add_tone(buf, 0.09, 0.14, 659.25, 0.24, ((1.0, 1.0), (2.0, 0.2)), 0.005, 20.0)
    save_m4a(buf, os.path.join(SFX_DIR, "card_flip.m4a"), "48k")

    # 4. card_next.m4a — gentle page swish + sparkling soft chime (0.28s)
    n = int(0.28 * SR)
    noise = bandpass_noise(n, 0.42, 0.09, seed=22)
    buf = [0.0] * n
    for i in range(n):
        t = i / n
        env = math.sin(math.pi * min(1.0, t * 1.4)) ** 1.5 * math.exp(-t * 3.0)
        buf[i] += 0.30 * env * noise[i]
    add_tone(buf, 0.04, 0.20, 587.33, 0.25, ((1.0, 1.0), (2.0, 0.25)), 0.006, 14.0)
    add_tone(buf, 0.09, 0.18, 880.0, 0.28, ((1.0, 1.0), (2.0, 0.18)), 0.006, 13.0)
    save_m4a(buf, os.path.join(SFX_DIR, "card_next.m4a"), "48k")

    # 5. category_select.m4a — sparkling ascending two-note celesta chime (0.30s)
    n = int(0.30 * SR)
    buf = [0.0] * n
    add_tone(buf, 0.0, 0.22, 523.25, 0.32, ((1.0, 1.0), (2.0, 0.28), (4.0, 0.10)), 0.005, 11.0)
    add_tone(buf, 0.07, 0.22, 783.99, 0.36, ((1.0, 1.0), (2.0, 0.25), (4.0, 0.10)), 0.005, 10.0)
    save_m4a(buf, os.path.join(SFX_DIR, "category_select.m4a"), "48k")

    # 6. save_sparkle.m4a — magical 4-note harp/celesta sparkle arpeggio (0.58s)
    n = int(0.58 * SR)
    buf = [0.0] * n
    for idx, f in enumerate([523.25, 659.25, 783.99, 1046.50]):
        add_tone(buf, idx * 0.075, 0.36, f, 0.32, ((1.0, 1.0), (2.0, 0.28), (3.0, 0.10)), 0.006, 7.5)
    save_m4a(buf, os.path.join(SFX_DIR, "save_sparkle.m4a"), "48k")

    # 7. correct.m4a — cheerful bright xylophone chord (0.44s)
    n = int(0.44 * SR)
    buf = [0.0] * n
    add_tone(buf, 0.0, 0.26, 587.33, 0.34, ((1.0, 1.0), (2.0, 0.22), (3.0, 0.08)), 0.004, 10.0)
    add_tone(buf, 0.08, 0.32, 880.0, 0.38, ((1.0, 1.0), (2.0, 0.22), (3.0, 0.08)), 0.004, 8.5)
    add_tone(buf, 0.15, 0.28, 1174.66, 0.30, ((1.0, 1.0), (2.0, 0.16)), 0.004, 8.0)
    save_m4a(buf, os.path.join(SFX_DIR, "correct.m4a"), "48k")

    # 8. wrong.m4a — soft gentle friendly wooden boop (0.32s)
    n = int(0.32 * SR)
    buf = [0.0] * n
    add_tone(buf, 0.0, 0.15, 349.23, 0.35, ((1.0, 1.0), (2.0, 0.18)), 0.008, 15.0)
    add_tone(buf, 0.11, 0.19, 293.66, 0.32, ((1.0, 1.0), (2.0, 0.15)), 0.008, 13.0)
    save_m4a(buf, os.path.join(SFX_DIR, "wrong.m4a"), "48k")

    # 9. level_up.m4a — joyful 5-note mini fanfare (0.85s)
    n = int(0.85 * SR)
    buf = [0.0] * n
    notes = [(0.0, 523.25), (0.09, 659.25), (0.18, 783.99), (0.28, 1046.50), (0.42, 1318.51)]
    for st, f in notes:
        add_tone(buf, st, 0.42, f, 0.30, ((1.0, 1.0), (2.0, 0.28), (3.0, 0.12)), 0.006, 5.5)
    save_m4a(buf, os.path.join(SFX_DIR, "level_up.m4a"), "48k")

    print("Generated 9 UI SFX files.")


# ===================== 2. 18 UNIQUE CATEGORY AMBIENCES =====================
def build_ambiences():
    DUR = 8.0  # 8.0s seamless loops -> ~48 KB each
    N = int(DUR * SR)

    def make_loop(name: str, fn):
        buf = [0.0] * N
        fn(buf)
        # Soft global warm lowpass to remove any digital harshness
        buf = lowpass(buf, 0.65)
        save_m4a(buf, os.path.join(AMB_DIR, f"{name}.m4a"), "48k")

    # 1. hayvanlar — Sunlit woodland breeze + playful gentle birdsong
    def amb_hayvanlar(buf):
        bed = seamless_noise_bed(N, 0.12, 0.02, 0.28, seed=101, swell_cycles=2)
        for i in range(N):
            buf[i] += bed[i]
        add_pad_chord(buf, [196.0, 293.66, 392.0], amp=0.14, lfo_hz=0.25)
        for st, bf, sw in [(0.8, 2200, 650), (1.05, 2500, 500), (3.2, 1950, 720), (5.4, 2400, 600), (5.68, 2650, 480), (7.0, 2100, 550)]:
            add_bird_chirp(buf, st, bf, sw, 0.15, 0.14)

    # 2. doga — Babbling mountain brook + serene alpine wind
    def amb_doga(buf):
        stream = seamless_noise_bed(N, 0.28, 0.04, 0.40, seed=102, swell_cycles=3)
        for i in range(N):
            buf[i] += stream[i]
        add_pad_chord(buf, [174.61, 261.63, 349.23, 440.0], amp=0.16, lfo_hz=0.25)
        for st, f in [(1.2, 698.46), (3.4, 880.0), (5.8, 783.99)]:
            add_tone(buf, st, 0.6, f, 0.08, ((1.0, 1.0), (2.0, 0.15)), 0.03, 5.0)

    # 3. uzay — Ethereal shimmering cosmic nebula synth pad & starlight pulses
    def amb_uzay(buf):
        add_pad_chord(buf, [110.0, 164.81, 220.0, 329.63, 493.88], amp=0.24, lfo_hz=0.125)
        for st, f in [(0.5, 987.77), (2.1, 1318.51), (4.0, 880.0), (6.2, 1174.66)]:
            add_tone(buf, st, 1.6, f, 0.09, ((1.0, 1.0), (2.0, 0.35), (3.0, 0.12)), 0.18, 2.2, vibrato_hz=3.5, vibrato_depth=0.004)

    # 4. archaeology — Mystical desert wind + resonant ancient pentatonic flute shimmer
    def amb_archaeology(buf):
        wind = seamless_noise_bed(N, 0.10, 0.015, 0.36, seed=104, swell_cycles=1)
        for i in range(N):
            buf[i] += wind[i]
        add_pad_chord(buf, [146.83, 220.0, 293.66], amp=0.18, lfo_hz=0.25)
        # Ancient D Hijaz / modal flute phrases
        for st, f, d in [(0.6, 587.33, 1.2), (2.2, 622.25, 0.9), (3.5, 587.33, 1.3), (5.4, 440.0, 1.5)]:
            add_tone(buf, st, d, f, 0.13, ((1.0, 1.0), (2.0, 0.12), (3.0, 0.06)), 0.14, 1.8, vibrato_hz=4.5, vibrato_depth=0.006)

    # 5. legenderis — Enchanted fairytale harp arpeggio & magical chimes
    def amb_legenderis(buf):
        add_pad_chord(buf, [261.63, 329.63, 392.0, 493.88], amp=0.16, lfo_hz=0.25)
        arp = [523.25, 659.25, 783.99, 987.77, 1046.50, 987.77, 783.99, 659.25]
        for idx, f in enumerate(arp):
            add_tone(buf, idx * 0.5 + 0.1, 1.2, f, 0.12, ((1.0, 1.0), (2.0, 0.30), (3.0, 0.10)), 0.01, 3.5)
            add_tone(buf, 4.0 + idx * 0.5 + 0.1, 1.2, f * (9 / 8 if idx % 2 else 1.0), 0.10, ((1.0, 1.0), (2.0, 0.25)), 0.01, 3.8)

    # 6. bilim_teknoloji — Clean futuristic lo-fi synth pulses & crystal pings
    def amb_bilim(buf):
        add_pad_chord(buf, [130.81, 196.0, 293.66, 392.0], amp=0.18, lfo_hz=0.5)
        seq = [523.25, 659.25, 783.99, 659.25, 587.33, 783.99, 880.0, 783.99]
        for rep in range(2):
            for idx, f in enumerate(seq):
                add_tone(buf, rep * 4.0 + idx * 0.5, 0.35, f, 0.11, ((1.0, 1.0), (2.0, 0.2)), 0.01, 7.0)

    # 7. vucudumuz — Warm soothing rhythmic gentle heartbeat + comforting pad
    def amb_vucudumuz(buf):
        add_pad_chord(buf, [164.81, 246.94, 329.63], amp=0.19, lfo_hz=0.25)
        # Gentle 60 BPM "lub-dub" heartbeat (8 beats over 8s)
        for beat in range(8):
            add_tone(buf, beat * 1.0 + 0.05, 0.14, 72.0, 0.34, ((1.0, 1.0), (2.0, 0.35)), 0.015, 18.0)
            add_tone(buf, beat * 1.0 + 0.28, 0.12, 62.0, 0.24, ((1.0, 1.0), (2.0, 0.25)), 0.015, 20.0)

    # 8. duygular — Tender warm music-box celesta lullaby chords
    def amb_duygular(buf):
        add_pad_chord(buf, [220.0, 261.63, 329.63, 392.0], amp=0.17, lfo_hz=0.25)
        melody = [(0.2, 523.25), (1.2, 659.25), (2.2, 587.33), (3.2, 523.25), (4.2, 440.0), (5.2, 523.25), (6.2, 659.25), (7.2, 587.33)]
        for st, f in melody:
            add_tone(buf, st, 1.1, f, 0.13, ((1.0, 1.0), (2.0, 0.28), (4.0, 0.08)), 0.008, 3.2)

    # 9. sanat_kultur — Warm acoustic kalimba & studio harp melody
    def amb_sanat(buf):
        add_pad_chord(buf, [196.0, 246.94, 293.66, 392.0], amp=0.15, lfo_hz=0.25)
        kalimba = [392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 440.0,
                   392.0, 493.88, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33]
        for idx, f in enumerate(kalimba):
            add_tone(buf, idx * 0.5, 0.55, f, 0.14, ((1.0, 1.0), (2.0, 0.18), (3.0, 0.05)), 0.005, 5.5)

    # 10. spor — Upbeat joyful light rhythmic marimba pulse
    def amb_spor(buf):
        add_pad_chord(buf, [174.61, 261.63, 349.23], amp=0.13, lfo_hz=0.5)
        groove = [349.23, 440.0, 523.25, 440.0, 587.33, 523.25, 440.0, 523.25]
        for rep in range(2):
            for idx, f in enumerate(groove):
                add_tone(buf, rep * 4.0 + idx * 0.5, 0.28, f, 0.18, ((1.0, 1.0), (2.0, 0.22)), 0.004, 10.0)
                if idx % 2 == 0:
                    add_tone(buf, rep * 4.0 + idx * 0.5, 0.14, 130.81, 0.20, ((1.0, 1.0),), 0.005, 16.0)

    # 11. tasitlar — Cozy gentle travel rhythm + cheerful marimba
    def amb_tasitlar(buf):
        breeze = seamless_noise_bed(N, 0.16, 0.03, 0.18, seed=111, swell_cycles=4)
        for i in range(N):
            buf[i] += breeze[i]
        add_pad_chord(buf, [196.0, 293.66, 392.0], amp=0.14, lfo_hz=0.5)
        for beat in range(16):
            amp = 0.16 if beat % 4 == 0 else 0.09
            add_tone(buf, beat * 0.5, 0.16, 196.0 if beat % 2 == 0 else 293.66, amp, ((1.0, 1.0), (2.0, 0.15)), 0.006, 14.0)

    # 12. yapilar — Peaceful sunlit city plaza chimes & warm chord
    def amb_yapilar(buf):
        add_pad_chord(buf, [220.0, 277.18, 329.63, 440.0], amp=0.18, lfo_hz=0.25)
        for st, f in [(0.4, 659.25), (2.4, 880.0), (4.4, 554.37), (6.4, 659.25)]:
            add_tone(buf, st, 1.8, f, 0.11, ((1.0, 1.0), (2.0, 0.30), (3.0, 0.12)), 0.02, 2.2)

    # 13. meyveler — Bright cheerful sunlit orchard marimba & soft birds
    def amb_meyveler(buf):
        add_pad_chord(buf, [261.63, 329.63, 392.0], amp=0.14, lfo_hz=0.25)
        notes = [523.25, 587.33, 659.25, 783.99, 659.25, 783.99, 880.0, 783.99]
        for rep in range(2):
            for idx, f in enumerate(notes):
                add_tone(buf, rep * 4.0 + idx * 0.5 + 0.05, 0.32, f, 0.13, ((1.0, 1.0), (2.0, 0.2)), 0.005, 9.0)
        add_bird_chirp(buf, 1.8, 2500, 520, 0.13, 0.10)
        add_bird_chirp(buf, 5.9, 2350, 580, 0.14, 0.10)

    # 14. sebzeler — Fresh morning garden breeze + crisp wooden xylophone droplets
    def amb_sebzeler(buf):
        breeze = seamless_noise_bed(N, 0.14, 0.025, 0.22, seed=114, swell_cycles=2)
        for i in range(N):
            buf[i] += breeze[i]
        add_pad_chord(buf, [246.94, 293.66, 369.99], amp=0.15, lfo_hz=0.25)
        for idx, f in enumerate([587.33, 739.99, 880.0, 739.99, 659.25, 739.99, 987.77, 880.0]):
            add_tone(buf, idx * 1.0 + 0.25, 0.45, f, 0.12, ((1.0, 1.0), (2.0, 0.18)), 0.006, 7.0)

    # 15. tarim_bitkiler — Golden countryside meadow wind + warm acoustic drone
    def amb_tarim(buf):
        wind = seamless_noise_bed(N, 0.11, 0.02, 0.26, seed=115, swell_cycles=2)
        for i in range(N):
            buf[i] += wind[i]
        add_pad_chord(buf, [146.83, 220.0, 293.66, 369.99], amp=0.18, lfo_hz=0.25)
        for st, f in [(0.5, 440.0), (2.5, 587.33), (4.5, 554.37), (6.5, 440.0)]:
            add_tone(buf, st, 1.4, f, 0.11, ((1.0, 1.0), (2.0, 0.20)), 0.03, 2.8)

    # 16. gida_besin — Cozy warm kitchen gentle music box + soft cheerful bounce
    def amb_gida(buf):
        add_pad_chord(buf, [261.63, 329.63, 440.0], amp=0.15, lfo_hz=0.25)
        notes = [523.25, 659.25, 587.33, 698.46, 659.25, 783.99, 698.46, 587.33]
        for idx, f in enumerate(notes):
            add_tone(buf, idx * 1.0 + 0.15, 0.65, f, 0.13, ((1.0, 1.0), (2.0, 0.22), (3.0, 0.06)), 0.006, 5.0)

    # 17. esyalar — Cozy home soft wooden clock-tick + warm electric piano pad
    def amb_esyalar(buf):
        add_pad_chord(buf, [196.0, 246.94, 329.63, 392.0], amp=0.17, lfo_hz=0.25)
        for sec in range(8):
            f_tick = 1150.0 if sec % 2 == 0 else 920.0
            add_tone(buf, sec * 1.0 + 0.02, 0.05, f_tick, 0.11, ((1.0, 1.0), (2.0, 0.3)), 0.002, 55.0)
            add_tone(buf, sec * 1.0 + 0.52, 0.05, f_tick * 0.85, 0.08, ((1.0, 1.0),), 0.002, 60.0)

    # 18. meslekler — Friendly upbeat workshop ukulele/kalimba groove
    def amb_meslekler(buf):
        add_pad_chord(buf, [174.61, 220.0, 261.63, 349.23], amp=0.15, lfo_hz=0.5)
        pat = [440.0, 523.25, 659.25, 523.25, 587.33, 523.25, 440.0, 392.0]
        for rep in range(2):
            for idx, f in enumerate(pat):
                add_tone(buf, rep * 4.0 + idx * 0.5, 0.34, f, 0.14, ((1.0, 1.0), (2.0, 0.25)), 0.005, 8.5)

    specs = [
        ("hayvanlar", amb_hayvanlar),
        ("doga", amb_doga),
        ("uzay", amb_uzay),
        ("archaeology", amb_archaeology),
        ("legenderis", amb_legenderis),
        ("bilim_teknoloji", amb_bilim),
        ("vucudumuz", amb_vucudumuz),
        ("duygular", amb_duygular),
        ("sanat_kultur", amb_sanat),
        ("spor", amb_spor),
        ("tasitlar", amb_tasitlar),
        ("yapilar", amb_yapilar),
        ("meyveler", amb_meyveler),
        ("sebzeler", amb_sebzeler),
        ("tarim_bitkiler", amb_tarim),
        ("gida_besin", amb_gida),
        ("esyalar", amb_esyalar),
        ("meslekler", amb_meslekler),
    ]
    for name, fn in specs:
        make_loop(name, fn)
    print(f"Generated {len(specs)} seamless category ambient loops.")


if __name__ == "__main__":
    build_sfx()
    build_ambiences()
    total = 0
    for d in (SFX_DIR, AMB_DIR):
        for fn in os.listdir(d):
            total += os.path.getsize(os.path.join(d, fn))
    print(f"Total audio library size: {total / 1024:.1f} KB ({total / 1024 / 1024:.2f} MB)")
