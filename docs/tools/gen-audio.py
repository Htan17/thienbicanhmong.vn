#!/usr/bin/env python3
"""Sinh âm thanh mặc định của Thiên Kiêu Bí Cảnh hoàn toàn bằng mã (tổng hợp số).

Không dùng mẫu âm, tệp nhạc hay thư viện âm thanh bên ngoài: mọi âm đều được tạo từ sóng sin, nhiễu
và thuật toán Karplus-Strong. Kết quả tất định (seed cố định): chạy lại cho cùng nội dung âm thanh.

Chạy:   python3 tools/gen-audio.py [thư-mục-đầu-ra]      (mặc định: audio/ ở thư mục gốc dự án)
Cần:    Python 3 + numpy + scipy, và ffmpeg có bộ mã hoá libmp3lame (để ghi .mp3)
Đầu ra: audio/sfx/*.mp3   25 hiệu ứng stereo, khớp khoá AUDIO_URLS trong src/lib/audio.js (nhạc nền đã bỏ khỏi app)
Cao độ các hiệu ứng lấy theo bảng nốt WebAudio trong src/lib/audio.js để nghe cùng "họ" với âm giao diện;
app vẫn tự sinh âm bằng WebAudio nếu tệp không tải được.

Tối ưu: mọi tệp được chuẩn hoá độ to (RMS theo từng nhóm, trần đỉnh -1.5 dBFS qua bộ giới hạn mềm), lọc bỏ
âm trầm dưới 35 Hz, cắt đuôi im lặng của hiệu ứng, ghi kèm tiêu đề Xing/LAME để trình duyệt cắt độ trễ bộ mã hoá
(nhạc nền lặp liền mạch), hiệu ứng stereo 96 kbps (đợt 31: giọng chuông FM + hoà âm lệch + hồi âm, mở rộng stereo nhẹ).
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


def rich(freq, dur, decay, attack=0.003):
    """Giọng chuông/đàn 'dày' hơn partials(): điều biến tần số (FM) có chỉ số giảm dần (đầu nốt sáng, đuôi ấm),
    thêm lớp lệch tần 0,4% tạo độ lung linh, hoạ âm bậc 2 và một nhịp 'chạm' ngắn ở đầu nốt (như búa gõ chuông)."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    env = np.exp(-decay * t) * np.minimum(1.0, t / attack)
    idx = 1.9 * np.exp(-decay * 1.6 * t)
    mod = np.sin(2 * np.pi * freq * 3.5 * t)
    body = 0.7 * np.sin(2 * np.pi * freq * t + idx * mod)
    body += 0.26 * np.sin(2 * np.pi * freq * 1.004 * t + 0.6 * idx * mod)
    body += 0.18 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-decay * 0.6 * t)
    sig = body * env
    k = int(SR * 0.005)
    if n > k:
        tr = np.random.default_rng(int(freq) % 9973).standard_normal(k)
        tr = bandpass(tr, min(freq * 1.5, 8000), 12000)
        sig[:k] += 0.10 * tr * np.linspace(1, 0, k)
    return fade_edges(lowpass(sig, 7500), 0.0, 0.01)   # cắt bớt phần chói trên 7,5 kHz (nghe 'lung linh' nhưng không gắt)


def widen(x, amt=0.3):
    """Mono -> stereo: hai nhánh trễ khác nhau (12 ms / 19 ms, đã lọc bớt âm cao) cho cảm giác rộng nhưng vẫn gộp mono không bị triệt tiêu."""
    def dl(sig, d):
        return np.concatenate([np.zeros(d), sig])[:len(sig)]
    left = x + amt * lowpass(dl(x, int(SR * 0.012)), 6000)
    right = x + amt * lowpass(dl(x, int(SR * 0.019)), 6000)
    return np.stack([left, right], axis=1)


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
    b.put(rich(900, .32, 9), 0, .8)
    b.put(rich(1200, .36, 8), .07, .8)
    return reverb(b.get(), .25, .22, 21, .2)


def sfx_correct():
    b = Buf()
    for i, f in enumerate([660, 880, 1320]):
        b.put(rich(f, .55, 6.5), i * .1, .8)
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
        b.put(rich(f, .45, 7), i * .1, .75)
    b.put(rich(1047, .9, 3.8), .3, .85)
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
        b.put(rich(f, .5, 6), i * .08, .7)
    b.put(rich(1568, .7, 3.2), .32, .55)
    rng = np.random.default_rng(31)
    for k in range(7):
        b.put(partials(float(rng.choice([2349, 2637, 3136, 3520])), .18, [(1, 1)], 18), .12 + k * .06, .18)
    return reverb(b.get(), .5, .3, 25, .4)


def sfx_victory():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047]):
        b.put(rich(f, .5, 5.5), i * .12, .6)
        b.put(lowpass(partials(f, .28, BRASS, 6, .02), 3500), i * .12, .3)
    for f, g in [(1047, .5), (1319, .45), (1568, .45)]:
        b.put(rich(f, 1.1, 2.6), .5, g)
    b.put(lowpass(partials(523, 1.0, BRASS, 2.2, .03), 3000), .5, .35)
    b.put(partials(2093, .9, [(1, 1)], 6), .55, .15)
    return reverb(b.get(), .7, .32, 26, .6)


def sfx_combo():
    b = Buf()
    for i, f in enumerate([988, 1319, 1568]):
        b.put(rich(f, .4, 8), i * .07, .75)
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
        b.put(rich(f, .5, 6), i * .09, .7)
    b.put(rich(1976, 1.0, 3.0), .45, .8)
    b.put(partials(3951, .5, [(1, 1)], 9), .5, .12)
    return reverb(b.get(), .6, .3, 41, .5)


def sfx_levelup():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047, 1319, 1568]):
        b.put(rich(f, .4, 8), i * .1, .65)
    b.put(rich(2093, 1.1, 2.8), .6, .85)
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
        b.put(rich(f, .4, 8), t0, .3)
    for f, g in [(1047, .5), (1319, .42), (1568, .42)]:
        b.put(lowpass(partials(f, 1.0, BRASS, 2.4, .03), 4200), .74, g * .6)
        b.put(rich(f, 1.2, 2.4), .74, g)
    b.put(partials(2093, 1.0, [(1, 1)], 5), .78, .14)
    return reverb(b.get(), .8, .34, 43, .7)


def sfx_ding():
    b = Buf()
    b.put(rich(1175, .45, 7), 0, .75)
    b.put(rich(1568, .55, 6), .07, .7)
    return reverb(b.get(), .3, .22, 44, .25)


def sfx_magic():
    b = Buf()
    for i, f in enumerate([1047, 1319, 1568, 2093]):
        b.put(rich(f, .45, 7), i * .06, .6)
    b.put(glide(900, 2600, .55, [(1, 1), (2, .2)], 3.4, .02), 0, .22)
    rng = np.random.default_rng(45)
    for k in range(9):
        b.put(partials(float(rng.choice([1760, 2349, 2637, 3136, 3520])), .22, [(1, 1)], 14), .1 + k * .07, .16)
    b.put(rich(1760, .6, 4.5), .3, .45)
    return reverb(b.get(), .6, .32, 45, .5)


def sfx_buy():
    b = Buf()
    b.put(partials(880, .08, [(1, 1), (2, .5), (3, .3)], 32), 0, .6)
    b.put(partials(1320, .08, [(1, 1), (2, .5), (3, .3)], 32), .06, .6)
    b.put(rich(1760, .45, 7), .12, .75)
    b.put(partials(2640, .3, [(1, 1)], 14), .14, .2)
    return reverb(b.get(), .3, .2, 46, .25)


def sfx_quest_done():
    b = Buf()
    for i, f in enumerate([523, 659, 784, 1047]):
        b.put(lowpass(partials(f, .3, SOFT + [(4, .06)], 8), 3600), i * .08, .6)
    b.put(rich(1568, 1.0, 3.0), .32, .75)
    b.put(partials(784, 1.0, SOFT, 3.0), .32, .45)
    return reverb(b.get(), .55, .28, 47, .45)


# ---- đợt 31: các âm sự kiện trước đây chỉ có bản WebAudio ----
def sfx_coin():
    b = Buf()
    b.put(rich(1319, .12, 26), 0, .7)
    b.put(rich(1760, .4, 8), .06, .8)
    return reverb(b.get(), .25, .2, 51, .2)


def sfx_rankup():
    b = Buf()
    for i, f in enumerate([392, 523, 659, 784]):
        b.put(lowpass(partials(f, .3, BRASS, 7, .015), 3600), i * .1, .5)
        b.put(rich(f * 2, .4, 8), i * .1, .5)
    for f, g in [(1047, .6), (1319, .5), (1568, .5)]:
        b.put(rich(f, 1.0, 3.0), .45, g)
    return reverb(b.get(), .7, .32, 52, .6)


def sfx_medal():
    b = Buf()
    b.put(rich(1319, .25, 8), 0, .7)
    b.put(rich(1760, .25, 8), .1, .7)
    b.put(rich(2637, .9, 3.2), .2, .75)
    b.put(rich(1319, .9, 3.2), .2, .45)
    return reverb(b.get(), .55, .3, 53, .5)


def sfx_perfect():
    b = Buf()
    for i, f in enumerate([1568, 2093, 2637, 3136]):
        b.put(rich(f, .35, 12), i * .05, .6)
    b.put(rich(2093, .9, 3.0), .22, .7)
    b.put(rich(1568, .9, 3.0), .22, .5)
    b.put(rich(1047, .9, 3.0), .22, .4)
    return reverb(b.get(), .6, .32, 54, .5)


def sfx_pass_claim():
    b = Buf()
    for i, f in enumerate([659, 880, 1319, 1760]):
        b.put(rich(f, .35, 9), i * .07, .65)
    b.put(rich(2349, 1.0, 3.2), .3, .75)
    b.put(rich(1175, 1.0, 3.2), .3, .45)
    rng = np.random.default_rng(55)
    for k in range(6):
        b.put(rich(float(rng.choice([2637, 3136, 3520, 4186])), .18, 16), .35 + k * .06, .14)
    return reverb(b.get(), .65, .32, 55, .55)


def sfx_gate_open():
    b = Buf()
    b.put(lowpass(glide(220, 1100, .4, [(1, 1), (2, .3)], 3.0, .02), 3000), 0, .35)
    for i, f in enumerate([262, 392, 523]):
        b.put(lowpass(partials(f, .28, BRASS, 7, .02), 3200), i * .1, .45)
    b.put(rich(784, .9, 3.4), .3, .7)
    b.put(rich(1047, .9, 3.4), .3, .55)
    return reverb(b.get(), .6, .3, 56, .5)


def sfx_streak():
    b = Buf()
    b.put(rich(440, .22, 9), 0, .65)
    b.put(rich(660, .22, 9), .08, .65)
    b.put(rich(880, .7, 4.0), .16, .75)
    b.put(lowpass(partials(220, .7, SOFT, 4.0, .02), 1500), .16, .45)
    rng = np.random.default_rng(57)
    crack = bandpass(rng.standard_normal(int(SR * .25)), 2500, 9000) * np.exp(-14 * np.arange(int(SR * .25)) / SR)
    b.put(crack, .12, .18)
    return reverb(b.get(), .45, .26, 57, .4)


def sfx_stageup():
    b = Buf()
    b.put(rich(587, .14, 10), 0, .65)
    b.put(rich(784, .14, 10), .08, .65)
    b.put(rich(1175, .55, 6), .16, .75)
    b.put(rich(1568, .45, 7), .2, .5)
    return reverb(b.get(), .4, .24, 58, .35)


SFX = {'click': sfx_click, 'hint': sfx_hint, 'correct': sfx_correct, 'wrong': sfx_wrong, 'success': sfx_success,
       'fail': sfx_fail, 'gacha': sfx_gacha, 'victory': sfx_victory, 'combo': sfx_combo,
       'error': sfx_error, 'reward': sfx_reward, 'levelup': sfx_levelup, 'fanfare': sfx_fanfare, 'ding': sfx_ding,
       'magic': sfx_magic, 'buy': sfx_buy, 'quest_done': sfx_quest_done,
       'coin': sfx_coin, 'rankup': sfx_rankup, 'medal': sfx_medal, 'perfect': sfx_perfect, 'pass_claim': sfx_pass_claim,
       'gate_open': sfx_gate_open, 'streak': sfx_streak, 'stageup': sfx_stageup}
# mục tiêu RMS (dBFS, đo trên đoạn có tiếng) cho từng hiệu ứng; mặc định -16.5. Âm nhỏ/ngắn thì thấp hơn.
SFX_RMS = {'click': -19.5, 'hint': -17.5, 'ding': -17.5, 'error': -16.5, 'buy': -17.5, 'wrong': -15.5, 'fail': -15.5, 'coin': -18.5, 'stageup': -17.5}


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


def main():
    sfx_dir = os.path.join(OUT, 'sfx')
    rows = []
    for name, fn in SFX.items():
        x = fade_edges(trim_tail(fn()), 0, .012)
        x = finalize(widen(x), SFX_RMS.get(name, -16.5))
        p = os.path.join(sfx_dir, name + '.mp3')
        write_mp3(p, x, 96, 2)  # mảng (n, 2) được ghi xen kẽ L,R
        rows.append((p, len(x) / SR, float(np.max(np.abs(x))), float(np.sqrt(np.mean(x ** 2)))))
    tot = 0
    for path, dur, pk, rms in rows:
        sz = os.path.getsize(path) / 1024
        tot += sz
        print(f'{os.path.relpath(path, OUT):28s} {dur:6.2f}s  peak {20*np.log10(pk):6.1f} dBFS  rms {20*np.log10(rms+1e-9):6.1f} dBFS  {sz:7.1f} KB')
    print(f'Tổng: {len(rows)} tệp, {tot/1024:.2f} MB')


if __name__ == '__main__':
    main()
