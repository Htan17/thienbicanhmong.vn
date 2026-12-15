// Tách file audio của sách thành từng đoạn đọc (dựa vào khoảng lặng) để gán đúng cho từng từ/câu.
export function speechRuns(x, rate, gapSec = 0.22) {
    const step = Math.max(1, Math.round(rate * 0.02)), rms = [];
    for (let i = 0; i < x.length; i += step) { let s = 0, n = 0; for (let j = i; j < Math.min(i + step, x.length); j++, n++) s += x[j] * x[j]; rms.push(Math.sqrt(s / n)); }
    const th = Math.max(0.008, [...rms].sort((a, b) => a - b)[Math.floor(rms.length * 0.95)] * 0.1), out = [], sec = step / rate;
    rms.forEach((v, i) => { if (v < th) return; const t = i * sec, last = out[out.length - 1]; if (last && t - last[1] < gapSec) last[1] = t + sec; else out.push([t, t + sec]); });
    return out.filter(r => r[1] - r[0] > 0.08);
}
/** Gộp các đoạn cách nhau gần nhất cho tới khi còn đúng n đoạn; skip = số đoạn mở đầu bỏ qua. Không đủ đoạn -> null. */
export function fitRuns(runs, n, skip = 0) {
    if (!runs || !n || runs.length < n + skip) return null;
    const r = runs.map(a => [...a]);
    while (r.length > n + skip) { let k = 1; for (let i = 2; i < r.length; i++) if (r[i][0] - r[i - 1][1] < r[k][0] - r[k - 1][1]) k = i; r[k - 1][1] = r[k][1]; r.splice(k, 1); }
    return r.slice(skip);
}
