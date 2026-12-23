#!/usr/bin/env python3
"""Sinh audio/thanmoc/than_moc.mp3: nhạc nền lặp liền mạch 48 s, tổng hợp số (không dùng mẫu có sẵn). Cần numpy + ffmpeg."""
import subprocess, wave
import numpy as np
SR, LOOP = 32000, 48
N = SR * LOOP
mix = np.zeros(N)
rnd = np.random.default_rng(7)

def add(freq, start, dur, vol, attack):
    t = np.arange(int(dur * SR)) / SR
    env = np.minimum(t / attack, 1) * np.clip(1 - (t - attack) / (dur - attack), 0, 1) ** 2
    idx = (int(start * SR) + np.arange(len(t))) % N      # đuôi nốt vòng về đầu → lặp không đứt
    np.add.at(mix, idx, vol * env * np.sin(2 * np.pi * freq * t))

CHORDS = [[110, 164.81, 220, 329.63], [87.31, 130.81, 220, 349.23], [98, 146.83, 246.94, 392], [110, 164.81, 261.63, 329.63]]
for i, ch in enumerate(CHORDS):
    for j, f in enumerate(ch):
        for det in (0.997, 1.003):
            add(f * det, i * 12, 16, 0.12 if j < 2 else 0.08, 4)
BELLS = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]
t = 1.5
while t < LOOP:
    f = float(rnd.choice(BELLS))
    for k in range(4):                                   # vọng
        add(f, t + k * 0.43, 3, 0.11 * 0.4 ** k, 0.012)
    t += rnd.uniform(2.4, 5.0)
mix *= 0.7 / np.abs(mix).max()
out = np.concatenate([mix, mix[:int(0.3 * SR)]])          # thêm 0,3 s để bù độ trễ mã hoá mp3
with wave.open('/tmp/bgm.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype('<i2').tobytes())
import os; os.makedirs('audio/thanmoc', exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/bgm.wav', '-b:a', '64k', 'audio/thanmoc/than_moc.mp3'], check=True)
