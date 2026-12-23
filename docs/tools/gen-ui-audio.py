#!/usr/bin/env python3
"""Ghi âm bấm ra mp3 theo ĐÚNG công thức WebAudio trong src/lib/audio.js (bộ mặc định): cùng nốt, dạng sóng, lớp, bao hình, SFX_TRIM.
Không mô phỏng hồi âm rất nhẹ và bộ nén cuối (bộ nén vẫn áp dụng khi phát trong app). Cần numpy + ffmpeg."""
import json, re, subprocess
import numpy as np
SR = 44100
src = open('src/lib/audio.js', encoding='utf-8').read()
TRIM = json.loads(re.search(r'SFX_TRIM = Object\.freeze\((\{.*?\})\)', src).group(1))
LAYERS = {'sine': [(1, 0, 1, 1), (2, 4, .24, .55), (3.01, -4, .09, .35)], 'triangle': [(1, -6, .62, 1), (1, 6, .62, 1), (2, 0, .16, .5)],
          'square': [(1, -7, .5, 1), (1, 7, .5, 1)]}

def osc(kind, f, t):
    ph = 2 * np.pi * f * t
    if kind == 'sine': return np.sin(ph)
    out = np.zeros_like(t)
    for n in range(1, int(SR / 2 / f) + 1, 2):
        out += np.sin(n * ph) * (4 / np.pi / n if kind == 'square' else 8 / (np.pi * n) ** 2 * (-1) ** (n // 2))
    return out

def ramp(t, a, b, t0, t1):                      # exponentialRampToValueAtTime
    return a * (b / a) ** np.clip((t - t0) / (t1 - t0), 0, 1)

def lowpass(x, fc):                             # BiquadFilter lowpass, Q = 0.5 dB
    w = 2 * np.pi * fc / SR; al = np.sin(w) / (2 * 10 ** (.5 / 20)); c = np.cos(w)
    b0 = (1 - c) / 2; b1 = 1 - c; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al
    y = np.zeros_like(x); x1 = x2 = y1 = y2 = 0.0
    for i, v in enumerate(x):
        y[i] = o = (b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2) / a0
        x2, x1, y2, y1 = x1, v, y1, o
    return y

for key in ['CLICK', 'TAP', 'TYPE', 'TOGGLE', 'OPEN', 'CLOSE', 'SELECT', 'POP', 'FLIP']:
    notes = [(float(a), float(b), float(c), w, float(v)) for a, b, c, w, v in re.findall(r"\[([\d.]+),([\d.]+),([\d.]+),'(\w+)',([\d.]+)\]", re.search(r'^\s*%s: \[(.*)\],' % key, src, re.M).group(1))]
    mix = np.zeros(int(SR * (max(s + d for _, s, d, _, _ in notes) + .05)))
    for f, start, d, wave, vol in notes:
        t = np.arange(int(SR * (d + .03))) / SR
        atk = min(.012, d * .25)
        env = np.where(t < atk, ramp(t, .0001, vol, 0, atk), ramp(t, vol, .0001, atk, d))
        layers = [(1, 0, 1, 1)] if key in ('TYPE', 'TAP') else LAYERS[wave]
        tot = sum(l[2] for l in layers)
        x = np.zeros_like(t)
        for ratio, cents, la, rel in layers:
            g = ramp(t, la / tot, .0001, 0, d * rel) if rel < 1 else la / tot
            x += osc(wave, min(12000, f * ratio) * 2 ** (cents / 1200), t) * g
        x *= env
        if wave == 'square': x = lowpass(x, min(7000, max(1400, f * 4)))
        i = int(SR * start); mix[i:i + len(x)] += x[:len(mix) - i]
    mix *= TRIM.get(key, 1)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '192k', f'audio/sfx/{key.lower()}.mp3'],
                   input=(np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    print(key, len(notes), round(float(np.abs(mix).max()), 3))
