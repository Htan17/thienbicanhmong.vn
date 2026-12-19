#!/usr/bin/env python3
"""Sinh âm thanh mặc định của Thiên Kiêu Bí Cảnh hoàn toàn bằng mã (tổng hợp số).

Không dùng mẫu âm, tệp nhạc hay thư viện âm thanh bên ngoài: mọi âm đều được tạo từ sóng sin, nhiễu
và thuật toán Karplus-Strong. Kết quả tất định (seed cố định): chạy lại cho cùng nội dung âm thanh.

Chạy:   python3 tools/gen-audio.py [thư-mục-đầu-ra]      (mặc định: audio/ ở thư mục gốc dự án)
Cần:    Python 3 + numpy + scipy, và ffmpeg có bộ mã hoá libmp3lame (để ghi .mp3)
Đầu ra: audio/sfx/*.mp3   17 hiệu ứng, khớp khoá AUDIO_URLS trong src/lib/audio.js
        audio/bgm/*.mp3   4 bản nhạc nền, khớp BGM_TRACKS trong src/lib/audio.js
Cao độ các hiệu ứng lấy theo bảng nốt WebAudio trong src/lib/audio.js để nghe cùng "họ" với âm giao diện;
app vẫn tự sinh âm bằng WebAudio nếu tệp không tải được.

Tối ưu: mọi tệp được chuẩn hoá độ to (RMS theo từng nhóm, trần đỉnh -1.5 dBFS qua bộ giới hạn mềm), lọc bỏ
âm trầm dưới 35 Hz, cắt đuôi im lặng của hiệu ứng, ghi kèm tiêu đề Xing/LAME để trình duyệt cắt độ trễ bộ mã hoá
(nhạc nền lặp liền mạch), hiệu ứng mono 80 kbps, nhạc nền stereo 96 kbps.
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'audio')


# ---------------------------------------------------------------- tiện ích chung
def fade_edges(x, head=0.003, tail=0.012):
    """Làm mềm hai đầu để không có tiếng 'tách'."""
    x = x.copy()
    h, t = int(SR * head), int(SR * tail)
    if h and len(x) > h:
        x[:h] *= np.linspace(0, 1, h)
    if t and len(x) > t:
        x[-t:] *= np.linspace(1, 0, t)
    return x


def lowpass(x, fc, order=2):
    return sosfilt(butter(order, fc, 'low', fs=SR, output='sos'), x)


def bandpass(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def partials(freq, dur, parts, decay, attack=0.004):
    """Âm chuông/đàn: tổng các hoạ âm (tỉ lệ, biên độ), tắt dần theo hàm mũ."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for ratio, amp in parts:
        f = freq * ratio
        if f < SR * 0.45:
            sig += amp * np.sin(2 * np.pi * f * t)
    env = np.exp(-decay * t) * np.minimum(1.0, t / attack)
    return fade_edges(sig * env, 0.0, 0.01)


BELL = [(1, 1.0), (2, 0.42), (3, 0.18), (4.17, 0.09), (5.4, 0.04)]
SOFT = [(1, 1.0), (2, 0.3), (3, 0.08)]
BRASS = [(1, 1.0), (2, 0.55), (3, 0.38), (4, 0.26), (5, 0.17), (6, 0.1)]


def glide(f0, f1, dur, parts, decay, attack=0.005):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = f0 * (f1 / f0) ** (t / dur)
    ph = 2 * np.pi * np.cumsum(f) / SR
    sig = np.zeros(n)
    for ratio, amp in parts:
        sig += amp * np.sin(ph * ratio)
    return fade_edges(sig * np.exp(-decay * t) * np.minimum(1.0, t / attack), 0.0, 0.01)


def reverb(x, t60, wet, seed, tail=None):
    """Hồi âm đơn giản: nhân chập với nhiễu tắt dần (đã lọc bớt âm cao)."""
    n = int(SR * t60)
    r = np.random.default_rng(seed).standard_normal(n) * np.exp(-6.9 * np.arange(n) / n)
    r = lowpass(r, 5500)
    r /= np.sqrt((r ** 2).sum())
    y = fftconvolve(x, r)
    out = np.zeros(len(y))
    out[:len(x)] += x
    out += wet * y
    return out if tail is None else out[:len(x) + int(SR * tail)]


class Buf:
    """Bộ đệm có thể tự giãn khi đặt nốt vượt quá độ dài hiện tại."""

    def __init__(self):
        self.x = np.zeros(SR)

    def put(self, sig, t0, gain=1.0):
        i = int(round(t0 * SR))
        end = i + len(sig)
        if end > len(self.x):
            self.x = np.concatenate([self.x, np.zeros(end - len(self.x) + SR)])
        self.x[i:end] += sig * gain

    def get(self):
        nz = np.nonzero(np.abs(self.x) > 1e-6)[0]
        return self.x[:nz[-1] + 1] if len(nz) else self.x[:1]


def normalize(x, peak=0.8):
    m = np.max(np.abs(x))
    return x * (peak / m) if m > 0 else x


def write_mp3(path, data, kbps, channels):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    pcm = (np.clip(data, -1, 1) * 32767).astype('<i2')
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as tmp:
        wav = tmp.name
    try:
        with wave.open(wav, 'wb') as w:
            w.setnchannels(channels)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame',
                        '-b:a', f'{kbps}k', '-map_metadata', '-1', '-id3v2_version', '0',
                        path], check=True)
    finally:
        os.remove(wav)


# ---------------------------------------------------------------- hiệu ứng (mono)
def sfx_click():
    b = Buf()
    b.put(partials(1400, .06, [(1, 1), (2.3, .25)], 70), 0, .55)
    b.put(partials(700, .09, SOFT, 48), 0, .7)
    burst = bandpass(np.random.default_rng(11).standard_normal(int(SR * .012)), 1500, 6000)
    b.put(burst * np.linspace(1, 0, len(burst)), 0, .5)
    return b.get()


def sfx_hint():
    b = Buf()
    b.put(partials(900, .32, BELL, 9), 0, .8)
    b.put(partials(1200, .36, BELL, 8), .07, .8)
    return reverb(b.get(), .25, .22, 21, .2)


def sfx_correct():
    b = Buf()
    for i, f in enumerate([660, 880, 1320]):
        b.put(partials(f, .55, BELL, 6.5), i * .1, .8)
    b.put(partials(2640, .3, [(1, 1)], 14), .2, .25)
    return reverb(b.get(), .35, .25, 22, .3)


def sfx_wrong():
    b = Buf()
    x = glide(220, 150, .42, [(1, 1), (2, .5), (3, .33), (4, .2)], 4.5, .01)
    b.put(lowpass(x, 1400), 0, 1.0)
    b.put(glide(110, 80, .45, [(1, 1)], 5), 0, .7)
    return b.get()


def sfx_success():
    b = Buf()
    for i, f in enumerate([523, 659, 784]):
        b.put(partials(f, .45, BELL, 7), i * .1, .75)
    b.put(partials(1047, .9, BELL, 3.8), .3, .85)
    b.put(partials(2094, .6, [(1, 1)], 7), .3, .2)
    return reverb(b.get(), .55, .3, 23, .5)


def sfx_fail():
    b = Buf()
    for i, f in enumerate([330, 262, 196]):
        x = glide(f, f * .97, .32 if i < 2 else .5, [(1, 1), (2, .35), (3, .2)], 5)
        b.put(lowpass(x, 1800), i * .15, .9)
    return reverb(b.get(), .3, .15, 24, .25)


def sfx_gacha():
    b = Buf()
    for i, f in enumerate([784, 988, 1175, 1568]):
        b.put(partials(f, .5, BELL, 6), i * .08, .7)
    b.put(partials(1568, .7, BELL, 3.2), .32, .55)
    rng = np.random.default_rng(31)
    for k in range(7):
        b.put(partials(float(rng.choice([2349, 2637, 3136, 3520])), .18, [(1, 1)], 18), .12 + k * .06, .18)
    return reverb(b.get(), .5, .3, 25, .4)


def sfx_victory():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047]):
        b.put(partials(f, .5, BELL, 5.5), i * .12, .6)
        b.put(lowpass(partials(f, .28, BRASS, 6, .02), 3500), i * .12, .3)
    for f, g in [(1047, .5), (1319, .45), (1568, .45)]:
        b.put(partials(f, 1.1, BELL, 2.6), .5, g)
    b.put(lowpass(partials(523, 1.0, BRASS, 2.2, .03), 3000), .5, .35)
    b.put(partials(2093, .9, [(1, 1)], 6), .55, .15)
    return reverb(b.get(), .7, .32, 26, .6)


def sfx_combo():
    b = Buf()
    for i, f in enumerate([988, 1319, 1568]):
        b.put(partials(f, .4, BELL, 8), i * .07, .75)
    b.put(partials(2093, .35, [(1, 1)], 10), .2, .3)
    return reverb(b.get(), .3, .22, 27, .3)


# ---- hiệu ứng bổ sung: các âm sự kiện được app gọi nhiều nhưng trước đây chỉ có bản WebAudio ----
def sfx_error():
    """Lỗi thao tác (ERROR): hai nhịp trầm ngắn, nhẹ hơn WRONG."""
    b = Buf()
    for i, f in enumerate([200, 150]):
        x = glide(f, f * .9, .16 if i == 0 else .22, [(1, 1), (2, .5), (3, .3)], 9, .006)
        b.put(lowpass(x, 1300), i * .13, .9)
    return b.get()


def sfx_reward():
    b = Buf()
    for i, f in enumerate([659, 784, 988, 1319, 1568]):
        b.put(partials(f, .5, BELL, 6), i * .09, .7)
    b.put(partials(1976, 1.0, BELL, 3.0), .45, .8)
    b.put(partials(3951, .5, [(1, 1)], 9), .5, .12)
    return reverb(b.get(), .6, .3, 41, .5)


def sfx_levelup():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047, 1319, 1568]):
        b.put(partials(f, .4, BELL, 8), i * .1, .65)
    b.put(partials(2093, 1.1, BELL, 2.8), .6, .85)
    b.put(partials(1047, 1.0, SOFT, 3.2), .6, .4)
    rng = np.random.default_rng(42)
    for k in range(6):
        b.put(partials(float(rng.choice([2637, 3136, 3520, 4186])), .15, [(1, 1)], 20), .7 + k * .07, .14)
    return reverb(b.get(), .7, .32, 42, .6)


def sfx_fanfare():
    b = Buf()
    seq = [(0, 523, .12), (.14, 523, .08), (.26, 523, .08), (.38, 659, .16), (.56, 784, .16)]
    for t0, f, d in seq:
        b.put(lowpass(partials(f, d + .25, BRASS, 7, .015), 3800), t0, .55)
        b.put(partials(f, .4, BELL, 8), t0, .3)
    for f, g in [(1047, .5), (1319, .42), (1568, .42)]:
        b.put(lowpass(partials(f, 1.0, BRASS, 2.4, .03), 4200), .74, g * .6)
        b.put(partials(f, 1.2, BELL, 2.4), .74, g)
    b.put(partials(2093, 1.0, [(1, 1)], 5), .78, .14)
    return reverb(b.get(), .8, .34, 43, .7)


def sfx_ding():
    b = Buf()
    b.put(partials(1175, .45, BELL, 7), 0, .75)
    b.put(partials(1568, .55, BELL, 6), .07, .7)
    return reverb(b.get(), .3, .22, 44, .25)


def sfx_magic():
    b = Buf()
    for i, f in enumerate([1047, 1319, 1568, 2093]):
        b.put(partials(f, .45, BELL, 7), i * .06, .6)
    b.put(glide(900, 2600, .55, [(1, 1), (2, .2)], 3.4, .02), 0, .22)
    rng = np.random.default_rng(45)
    for k in range(9):
        b.put(partials(float(rng.choice([1760, 2349, 2637, 3136, 3520])), .22, [(1, 1)], 14), .1 + k * .07, .16)
    b.put(partials(1760, .6, BELL, 4.5), .3, .45)
    return reverb(b.get(), .6, .32, 45, .5)


def sfx_buy():
    b = Buf()
    b.put(partials(880, .08, [(1, 1), (2, .5), (3, .3)], 32), 0, .6)
    b.put(partials(1320, .08, [(1, 1), (2, .5), (3, .3)], 32), .06, .6)
    b.put(partials(1760, .45, BELL, 7), .12, .75)
    b.put(partials(2640, .3, [(1, 1)], 14), .14, .2)
    return reverb(b.get(), .3, .2, 46, .25)


def sfx_quest_done():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047]):
        b.put(lowpass(partials(f, .3, SOFT + [(4, .06)], 8), 3600), i * .08, .6)
    b.put(partials(1568, 1.0, BELL, 3.0), .32, .75)
    b.put(partials(784, 1.0, SOFT, 3.0), .32, .45)
    return reverb(b.get(), .55, .28, 47, .45)


SFX = {'click': sfx_click, 'hint': sfx_hint, 'correct': sfx_correct, 'wrong': sfx_wrong, 'success': sfx_success,
       'fail': sfx_fail, 'gacha': sfx_gacha, 'victory': sfx_victory, 'combo': sfx_combo,
       'error': sfx_error, 'reward': sfx_reward, 'levelup': sfx_levelup, 'fanfare': sfx_fanfare, 'ding': sfx_ding,
       'magic': sfx_magic, 'buy': sfx_buy, 'quest_done': sfx_quest_done}
# mục tiêu RMS (dBFS, đo trên đoạn có tiếng) cho từng hiệu ứng; mặc định -16.5. Âm nhỏ/ngắn thì thấp hơn.
SFX_RMS = {'click': -19.5, 'hint': -17.5, 'ding': -17.5, 'error': -16.5, 'buy': -17.5, 'wrong': -15.5, 'fail': -15.5}


# ---------------------------------------------------------------- chuẩn hoá độ to, cắt đuôi
def circ_filter(sos, x):
    """Lọc tuần hoàn (lặp 3 lần rồi lấy đoạn giữa) để điểm nối vòng lặp không bị gãy do trạng thái bộ lọc."""
    n = len(x)
    return sosfilt(sos, np.concatenate([x, x, x]), axis=0)[n:2 * n]


def finalize(x, rms_db, peak_db=-1.5, loop=False):
    """Lọc bỏ âm quá trầm, đưa độ to về mục tiêu (RMS trên đoạn có tiếng), giới hạn mềm để không vượt trần đỉnh."""
    hp = butter(2, 35, 'high', fs=SR, output='sos')
    x = circ_filter(hp, x) if loop else sosfilt(hp, x, axis=0)
    mono = x if x.ndim == 1 else x.mean(axis=1)
    w = int(SR * 0.05)
    nfr = max(1, len(mono) // w)
    fr = mono[:nfr * w].reshape(nfr, w)
    r = np.sqrt((fr ** 2).mean(axis=1))
    act = r[r > r.max() * 10 ** (-40 / 20)] if r.max() > 0 else r
    cur = float(np.sqrt((act ** 2).mean())) if len(act) else 1.0
    x = x * (10 ** (rms_db / 20) / max(cur, 1e-9))
    pk = 10 ** (peak_db / 20)
    return pk * np.tanh(x / pk)


def trim_tail(x, floor_db=-55, keep=0.02):
    """Bỏ phần đuôi im lặng (dưới floor_db so với đỉnh) để tệp ngắn gọn."""
    m = np.max(np.abs(x))
    idx = np.nonzero(np.abs(x) > m * 10 ** (floor_db / 20))[0]
    return x[:min(len(x), idx[-1] + int(SR * keep))] if len(idx) else x


# ---------------------------------------------------------------- nhạc nền "cổ phong" (stereo, lặp liền mạch)
def midi_f(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def pluck(freq, dur, decay=.9972, seed=0):
    """Đàn tranh/tỳ bà: Karplus-Strong."""
    N = max(8, int(round(SR / freq - 0.5)))
    n = int(SR * dur)
    y = np.zeros(n + N + 2)  # chừa 1 mẫu đầu = 0 để công thức y[i-N-1] luôn hợp lệ
    noise = np.random.default_rng(seed).uniform(-1, 1, N)
    noise = np.convolve(noise, np.ones(3) / 3, mode='same')  # bớt gắt
    y[1:N + 1] = noise
    s = N + 1
    end_all = n + 1
    while s < end_all:
        e = min(s + N, end_all)
        y[s:e] = decay * 0.5 * (y[s - N:e - N] + y[s - N - 1:e - N - 1])
        s = e
    y = lowpass(y[1:n + 1], 5200)
    y = y / (np.max(np.abs(y)) + 1e-9)
    return fade_edges(y, 0.0, 0.02)


def flute(freq, dur, seed=0):
    """Sáo trúc: sin + hoạ âm, rung nhẹ, hơi thở."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    vib = 0.006 * np.minimum(1, np.maximum(0, t - .25) / .4) * np.sin(2 * np.pi * 5.2 * t)
    ph = 2 * np.pi * np.cumsum(freq * (1 + vib)) / SR
    sig = np.sin(ph) + .32 * np.sin(2 * ph) + .1 * np.sin(3 * ph)
    breath = bandpass(np.random.default_rng(seed).standard_normal(n), freq * 1.5, freq * 4) * .05
    a, r = min(.09, dur * .3), min(.22, dur * .4)
    env = np.minimum(1, t / a) * np.minimum(1, (dur - t) / r)
    env = np.clip(env, 0, 1) * (0.85 + 0.15 * np.sin(2 * np.pi * 0.7 * t))
    return (sig + breath) * env


def pad(freqs, dur, att=.9, rel=.9):
    n = int(SR * dur)
    t = np.arange(n) / SR
    sig = np.zeros(n)
    for k, f in enumerate(freqs):
        sig += np.sin(2 * np.pi * f * t + k) + .25 * np.sin(2 * np.pi * 2 * f * t)
    env = np.minimum(1, t / att) * np.minimum(1, (dur - t) / rel)
    return lowpass(sig * np.clip(env, 0, 1), 1800) / max(1, len(freqs))


def bass(freq, dur):
    n = int(SR * dur)
    t = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * t) + .22 * np.sin(4 * np.pi * freq * t)
    return fade_edges(sig * np.exp(-1.1 * t) * np.minimum(1, t / .02), 0, .05)


def taiko(dur=.5):
    """Trống: sin trượt từ cao xuống trầm + chút nhiễu ở đầu."""
    x = glide(150, 52, dur, [(1, 1), (2, .25)], 7, .002)
    k = int(SR * .012)
    nz = lowpass(np.random.default_rng(5).standard_normal(k), 1800) * np.linspace(1, 0, k)
    x[:k] += nz * .6
    return x


def wood(freq=820):
    """Mõ gỗ: tiếng gõ ngắn."""
    return partials(freq, .09, [(1, 1), (2.4, .35), (4.1, .12)], 55, .001)


def pan(sig, p):
    """p từ -1 (trái) đến +1 (phải), công suất đều."""
    a = (p + 1) * np.pi / 4
    return sig * np.cos(a), sig * np.sin(a)


PENT = [0, 2, 4, 7, 9]    # ngũ cung trưởng: 1 2 3 5 6
PENT_M = [0, 3, 5, 7, 10]  # ngũ cung thứ: 1 b3 4 5 b7

# Mỗi bản nhạc = 1 cấu hình. Số liệu: bậc thang (idx) với 0 = âm chủ ở quãng 4; 5 bậc = 1 quãng tám.
# arp: các mẫu rải nốt (mỗi ô nhịp 1 mẫu, lặp theo chu kỳ 4 ô); phrases: câu sáo (bậc, số phách), mỗi câu 8 phách.
TRACKS = {
    'tien-am-co-phong': dict(  # bản mặc định (giữ nguyên giai điệu bản đầu)
        name='Tiên Âm Mặc Định', seed=493, bpm=72, bars=24, tonic=62, offs=PENT, rms=-19, reverb=(2.6, .30),
        bass=[38, 35, 33, 38], bass_fifth=[7, 7, 12, 7], bass_gain=(.5, .32), pad_gain=.20, pluck_gain=.42, flute_gain=.30,
        pad=[[146.83, 220.0, 369.99], [123.47, 146.83, 369.99], [110.0, 164.81, 246.94], [146.83, 220.0, 369.99]],
        arp=[[-5, -2, 0, 2, 3, 2, 0, -2], [-6, -3, -1, 0, 2, 0, -1, -3], [-7, -2, 1, 3, 6, 3, 1, -2], [-5, -3, 0, 2, 3, 5, 3, 2]],
        melody_bar=8, lift_bar=16, bells=[8, 16], drums=None,
        phrases=[[(3, 2), (5, 1), (4, 1), (3, 2), (2, 2)], [(2, 1), (3, 1), (5, 2), (4, 1), (3, 1), (1, 2)],
                 [(5, 2), (6, 1), (5, 1), (4, 2), (3, 2)], [(3, 1), (4, 1), (5, 1), (6, 1), (5, 2), (3, 2)],
                 [(6, 2), (7, 1), (6, 1), (5, 2), (4, 2)], [(7, 2), (8, 1), (7, 1), (6, 2), (5, 2)],
                 [(5, 1), (6, 1), (7, 1), (6, 1), (5, 2), (4, 2)], [(4, 2), (3, 2), (2, 2), (0, 2)]]),
    'tinh-tam': dict(  # tĩnh tâm học bài: chậm, thưa, nhiều khoảng ngân
        name='Tĩnh Tâm', seed=611, bpm=60, bars=20, tonic=60, offs=PENT, rms=-20, reverb=(3.2, .36),
        bass=[36, 33, 31, 36], bass_fifth=[7, 7, 7, 7], bass_gain=(.42, .0), pad_gain=.26, pluck_gain=.34, flute_gain=.28,
        pad=[[midi_f(m) for m in c] for c in ([48, 52, 55], [45, 48, 52], [43, 50, 55], [48, 52, 55])],
        arp=[[-5, 0, 2, 3], [-6, -2, 0, 1], [-4, 1, 3, 4], [-5, -2, 2, 3]],
        melody_bar=4, lift_bar=None, bells=[4, 12], drums=None,
        phrases=[[(2, 3), (3, 1), (4, 4)], [(5, 3), (4, 1), (3, 2), (2, 2)], [(3, 2), (4, 2), (5, 2), (6, 2)],
                 [(7, 3), (6, 1), (5, 2), (4, 2)], [(4, 4), (5, 2), (4, 2)], [(5, 2), (4, 2), (3, 2), (2, 2)],
                 [(3, 3), (2, 1), (1, 2), (0, 2)], [(3, 2), (2, 2), (1, 2), (0, 2)]]),
    'hao-khi': dict(  # hào khí đấu trí: nhanh, có trống và mõ
        name='Hào Khí', seed=777, bpm=96, bars=32, tonic=64, offs=PENT_M, rms=-18, reverb=(1.8, .22),
        bass=[40, 43, 45, 40], bass_fifth=[7, 7, 7, 7], bass_gain=(.55, .35), pad_gain=.16, pluck_gain=.40, flute_gain=.26,
        pad=[[midi_f(m) for m in c] for c in ([52, 59, 67], [55, 62, 59], [45, 52, 57], [52, 59, 67])],
        arp=[[-5, -2, 0, 1, 3, 1, 0, -2], [-4, -1, 1, 3, 4, 3, 1, -1], [-3, 0, 2, 3, 5, 3, 2, 0], [-5, -2, 0, 3, 5, 3, 0, -2]],
        melody_bar=8, lift_bar=20, bells=[8, 16, 24], drums=dict(start=0, full=8),
        phrases=[[(3, 1), (4, 1), (5, 2), (4, 1), (3, 1), (1, 2)], [(5, 2), (6, 1), (5, 1), (4, 2), (3, 2)],
                 [(3, 1), (1, 1), (3, 1), (5, 1), (4, 2), (3, 2)], [(5, 1), (6, 1), (7, 2), (6, 1), (5, 1), (4, 2)],
                 [(7, 2), (6, 1), (5, 1), (6, 2), (4, 2)], [(5, 1), (4, 1), (3, 1), (4, 1), (5, 2), (6, 2)],
                 [(6, 2), (7, 1), (6, 1), (5, 2), (3, 2)], [(5, 1), (4, 1), (3, 1), (4, 1), (5, 2), (6, 2)],
                 [(7, 2), (6, 1), (5, 1), (6, 2), (4, 2)], [(5, 1), (6, 1), (7, 2), (6, 1), (5, 1), (4, 2)],
                 [(6, 2), (7, 1), (6, 1), (5, 2), (3, 2)], [(5, 2), (4, 2), (3, 2), (0, 2)]]),
    'son-thuy': dict(  # sơn thủy: rải nốt dày như nước chảy, sáo thong thả
        name='Sơn Thủy', seed=905, bpm=84, bars=28, tonic=67, offs=PENT, rms=-20, reverb=(2.8, .34),
        bass=[43, 40, 38, 43], bass_fifth=[7, 7, 7, 7], bass_gain=(.45, .25), pad_gain=.20, pluck_gain=.30, flute_gain=.28,
        pad=[[midi_f(m) for m in c] for c in ([55, 62, 71], [52, 59, 67], [50, 57, 64], [55, 62, 71])],
        arp=[[-5, -3, -2, 0, 2, 3, 2, 0, -2, -3, -5, -3, -2, 0, -2, -3],
             [-6, -5, -3, -1, 0, 2, 0, -1, -3, -5, -6, -5, -3, -1, -3, -5],
             [-7, -5, -2, 0, 1, 3, 1, 0, -2, -5, -7, -5, -2, 0, -2, -5],
             [-5, -2, 0, 2, 3, 4, 3, 2, 0, -2, -5, -3, -2, 0, 2, 0]],
        melody_bar=4, lift_bar=None, bells=[4, 8, 12, 16, 20, 24], drums=None,
        phrases=[[(2, 3), (3, 1), (4, 2), (3, 2)], [(4, 2), (3, 2), (2, 2), (1, 2)], [(3, 2), (4, 1), (5, 1), (4, 2), (3, 2)],
                 [(2, 2), (1, 1), (2, 1), (3, 4)], [(5, 3), (4, 1), (3, 2), (2, 2)], [(4, 2), (5, 2), (4, 2), (2, 2)],
                 [(2, 3), (3, 1), (4, 2), (3, 2)], [(4, 2), (3, 2), (2, 2), (1, 2)], [(3, 2), (4, 1), (5, 1), (4, 2), (3, 2)],
                 [(5, 3), (4, 1), (3, 2), (2, 2)], [(4, 2), (5, 2), (4, 2), (2, 2)], [(3, 2), (2, 2), (1, 2), (0, 2)]]),
}


def make_track(cfg):
    rng = np.random.default_rng(cfg['seed'])
    beat = 60.0 / cfg['bpm']
    bar_s = 4 * beat
    bars = cfg['bars']
    loop_s = bars * bar_s
    offs, tonic = cfg['offs'], cfg['tonic']

    def lad(i):
        return midi_f(tonic + 12 * (i // 5) + offs[i % 5])

    hi_l, hi_r, lo, pad_l, pad_r = Buf(), Buf(), Buf(), Buf(), Buf()
    dr = cfg.get('drums')
    for bar in range(bars):
        t0 = bar * bar_s
        c = bar % 4
        p = pad(cfg['pad'][c], bar_s + 1.6)
        st0 = max(0.0, t0 - .4)
        pad_l.put(p, st0, cfg['pad_gain'])
        pad_r.put(np.roll(p, int(SR * .011)), st0, cfg['pad_gain'])
        g1, g2 = cfg['bass_gain']
        lo.put(bass(midi_f(cfg['bass'][c]), 2 * beat), t0, g1)
        if g2 > 0:
            lo.put(bass(midi_f(cfg['bass'][c] + cfg['bass_fifth'][c]), 2 * beat), t0 + 2 * beat, g2)
        # rải nốt đàn tranh
        pat = cfg['arp'][c]
        L = len(pat)
        for k, idx in enumerate(pat):
            if cfg['lift_bar'] is not None and bar >= cfg['lift_bar'] and k % 2 == 1:
                idx += 5
            strong = k == 0
            half = k == L // 2
            acc = 1.0 if strong else (.8 if half else .55 + .1 * rng.random())
            when = t0 + k * bar_s / L + rng.uniform(-.006, .006)
            note = pluck(lad(idx), 2.4 if L <= 8 else 1.8, seed=int(rng.integers(1e9)))
            sl, sr_ = pan(note, -.45 if k % 2 == 0 else .45)
            hi_l.put(sl, when, cfg['pluck_gain'] * acc)
            hi_r.put(sr_, when, cfg['pluck_gain'] * acc)
        if bar in cfg['bells']:
            ch = partials(lad(10), 3.0, BELL, 1.6)
            hi_l.put(ch, t0, .09)
            hi_r.put(ch, t0 + .02, .09)
        # trống + mõ
        if dr and bar >= dr['start']:
            full = bar >= dr['full']
            kb = taiko()
            for b_ in ([0, 2] if full else [0]):
                lo.put(kb, t0 + b_ * beat, .55 if full else .35)
            if full:
                if bar % 4 == 3:
                    lo.put(kb, t0 + 3.5 * beat, .40)
                    lo.put(kb, t0 + 3.75 * beat, .40)
                for b_ in range(4):
                    w = wood(820 if b_ % 2 == 0 else 980)
                    sl, sr_ = pan(w, .4 if b_ % 2 == 0 else -.4)
                    hi_l.put(sl, t0 + (b_ + .5) * beat, .16)
                    hi_r.put(sr_, t0 + (b_ + .5) * beat, .16)
    # giai điệu sáo
    ph = cfg['phrases']
    nph = (bars - cfg['melody_bar']) // 2
    for i in range(nph):
        t = (cfg['melody_bar'] + i * 2) * bar_s
        for idx, beats in ph[i % len(ph)] if i < len(ph) else ph[-1]:
            dur = beats * beat
            fl = flute(lad(idx), dur + .05, seed=int(rng.integers(1e9)))
            sl, sr_ = pan(fl, .12)
            hi_l.put(sl, t, cfg['flute_gain'])
            hi_r.put(sr_, t, cfg['flute_gain'])
            t += dur
    # gom, hồi âm, bọc đuôi để lặp liền mạch
    n = int(SR * loop_s)
    t60, wet_amt = cfg['reverb']
    chans = []
    for k, (hi, pd) in enumerate([(hi_l, pad_l), (hi_r, pad_r)]):
        bus = np.zeros(n + int(SR * 14))
        for src in (hi.get(), pd.get(), lo.get()):
            m = min(len(src), len(bus))
            bus[:m] += src[:m]
        wet = reverb(bus, t60, wet_amt, cfg['seed'] + k)
        out = wet[:n].copy()
        rest = wet[n:]
        out[:min(len(rest), n)] += rest[:n]
        chans.append(out)
    st = np.stack(chans, axis=1)
    st = circ_filter(butter(2, 9000, 'low', fs=SR, output='sos'), st)
    return finalize(st, cfg['rms'], loop=True)


def main():
    sfx_dir = os.path.join(OUT, 'sfx')
    bgm_dir = os.path.join(OUT, 'bgm')
    rows = []
    for name, fn in SFX.items():
        x = fade_edges(trim_tail(fn()), 0, .012)
        x = finalize(x, SFX_RMS.get(name, -16.5))
        p = os.path.join(sfx_dir, name + '.mp3')
        write_mp3(p, x, 80, 1)
        rows.append((p, len(x) / SR, float(np.max(np.abs(x))), float(np.sqrt(np.mean(x ** 2)))))
    for name, cfg in TRACKS.items():
        st = make_track(cfg)
        p = os.path.join(bgm_dir, name + '.mp3')
        write_mp3(p, st, 96, 2)  # mảng (n, 2) được ghi xen kẽ L,R
        rows.append((p, len(st) / SR, float(np.max(np.abs(st))), float(np.sqrt(np.mean(st ** 2)))))
    tot = 0
    for path, dur, pk, rms in rows:
        sz = os.path.getsize(path) / 1024
        tot += sz
        print(f'{os.path.relpath(path, OUT):28s} {dur:6.2f}s  peak {20*np.log10(pk):6.1f} dBFS  rms {20*np.log10(rms+1e-9):6.1f} dBFS  {sz:7.1f} KB')
    print(f'Tổng: {len(rows)} tệp, {tot/1024:.2f} MB')


if __name__ == '__main__':
    main()
