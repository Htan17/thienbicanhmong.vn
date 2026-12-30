// Tách file audio của sách thành từng đoạn đọc để gán đúng cho từng từ/câu.
//
// v2 (sửa lỗi "bấm 长 nghe ra 像"): bản cũ chỉ gộp các đoạn cách nhau gần nhất cho tới khi còn đủ n đoạn. Cách đó
// sai khi (a) từ 2-3 chữ có nhịp nghỉ giữa các chữ, (b) file có tiếng báo/đọc số ở đầu-cuối, (c) mỗi từ đọc 2 lần.
// Bản mới: tìm các đoạn tiếng nói mịn rồi QUY HOẠCH ĐỘNG (DP) để chia thành n nhóm sao cho
//   - ranh giới rơi vào khoảng lặng DÀI nhất có thể,
//   - độ dài mỗi nhóm khớp số chữ của từ/câu tương ứng (mỗi chữ Hán ≈ 0,2-0,4 giây),
//   - cho phép bỏ đoạn thừa ở đầu/cuối file (tiếng "tít", đọc số thứ tự...),
//   - tự thử "mỗi từ đọc 2 lần" và chọn cách hợp lý hơn,
// rồi trả thêm ĐỘ TIN CẬY để giao diện biết khi nào nên dùng giọng đọc của máy / nhờ người học canh nhịp tay.

/** Các đoạn có tiếng (giây): [[bắt đầu, kết thúc], ...]. Ngưỡng thích nghi theo độ ồn nền của chính tệp. */
export function speechRuns(x, rate, gapSec = 0.12) {
    const step = Math.max(1, Math.round(rate * 0.01)), rms = [];   // khung 10 ms
    for (let i = 0; i < x.length; i += step) { let s = 0, n = 0; for (let j = i; j < Math.min(i + step, x.length); j++, n++) s += x[j] * x[j]; rms.push(n ? Math.sqrt(s / n) : 0); }
    if (!rms.length) return [];
    const sorted = [...rms].sort((a, b) => a - b), q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
    // ngưỡng = max(sàn tuyệt đối, ~ 12% mức nói to, 3 lần độ ồn nền)
    const th = Math.max(0.006, q(0.95) * 0.12, q(0.1) * 3), out = [], sec = step / rate;
    rms.forEach((v, i) => { if (v < th) return; const t = i * sec, last = out[out.length - 1]; if (last && t - last[1] < gapSec) last[1] = t + sec; else out.push([t, t + sec]); });
    return out.filter(r => r[1] - r[0] > 0.06);
}

/** (cũ, giữ để tương thích) Gộp các đoạn cách nhau gần nhất cho tới khi còn đúng n đoạn. */
export function fitRuns(runs, n, skip = 0) {
    if (!runs || !n || runs.length < n + skip) return null;
    const r = runs.map(a => [...a]);
    while (r.length > n + skip) { let k = 1; for (let i = 2; i < r.length; i++) if (r[i][0] - r[i - 1][1] < r[k][0] - r[k - 1][1]) k = i; r[k - 1][1] = r[k][1]; r.splice(k, 1); }
    return r.slice(skip);
}

/** Số "chữ" của 1 dòng để ước lượng thời lượng đọc: chữ Hán = 1, 1 từ Latin ≈ 1,5, tối thiểu 1. */
export function textWeight(s) {
    const t = String(s || ''), cjk = (t.match(/[\u3400-\u9fff\uf900-\ufaff]/g) || []).length;
    if (cjk) return cjk;
    const lat = (t.match(/[A-Za-z\u00C0-\u1EF9]+/g) || []).length;
    return Math.max(1, Math.round(lat * 1.5));
}

const GAP_REWARD = 1.2, GAP_CAP = 1.0, DROP_RATE = 0.8, DROP_FIXED = 0.3, SLACK = 0.3;

// 1 lần DP cho k lần đọc mỗi dòng. Trả { groups:[[bắt đầu,kết thúc]...], cost } hoặc null.
function runDp(runs, w, unit) {
    const m = runs.length, n = w.length; if (m < n || !n) return null;
    const INF = 1e18, dur = runs.map(r => r[1] - r[0]);
    const dropPre = [0]; dur.forEach((d, i) => dropPre.push(dropPre[i] + DROP_RATE * d + DROP_FIXED));
    const drop = (a, b) => dropPre[b] - dropPre[a];                       // bỏ các đoạn [a, b)
    const gapAt = (p) => p > 0 ? Math.max(0, runs[p][0] - runs[p - 1][1]) : 0;
    const gcost = (p, i, wt) => { const d = runs[i - 1][1] - runs[p][0], e = wt * unit; const r = (d - e) / (e + SLACK); return r * r; };
    // dp[j][i]: đã chia xong j nhóm, nhóm cuối kết thúc ở đoạn i-1
    const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(INF)), from = Array.from({ length: n + 1 }, () => new Int32Array(m + 1).fill(-1));
    for (let j = 1; j <= n; j++) {
        for (let i = j; i <= m; i++) {
            let best = INF, bp = -1;
            for (let p = j - 1; p < i; p++) {
                let base;
                if (j === 1) base = drop(0, p); else { const prev = dp[j - 1][p]; if (prev >= INF) continue; base = prev - GAP_REWARD * Math.min(gapAt(p), GAP_CAP); }
                            const c = base + gcost(p, i, w[j - 1]);
                if (c < best) { best = c; bp = p; }
            }
            dp[j][i] = best; from[j][i] = bp;
        }
    }
    let bi = -1, bc = INF; for (let i = n; i <= m; i++) { const c = dp[n][i] + drop(i, m); if (c < bc) { bc = c; bi = i; } }
    if (bi < 0 || bc >= INF) return null;
    const groups = []; let i = bi; for (let j = n; j >= 1; j--) { const p = from[j][i]; groups.unshift([runs[p][0], runs[i - 1][1], p, i]); i = p; }
    return { groups, cost: bc };
}

/**
 * Căn các đoạn tiếng nói vào danh sách dòng.
 *   runs    : kết quả speechRuns
 *   weights : số chữ của từng dòng (textWeight)
 *   skip    : số dòng mở đầu của file cần bỏ qua (nút "Chỉnh lệch")
 * Trả { segs:[[bắt đầu,kết thúc]...], conf:0..1, reps:1|2 } hoặc null nếu không đủ đoạn.
 */
export function alignRuns(runs, weights, skip = 0) {
    if (!runs || !weights || !weights.length) return null;
    const w0 = [...Array(Math.max(0, skip)).fill(2), ...weights];
    if (runs.length < w0.length) return null;
    // chống chậm: quá nhiều đoạn thì nới khoảng lặng nhỏ nhất
    let rs = runs.map(r => [...r]);
    if (rs.length > 420) { const gaps = rs.slice(1).map((r, i) => r[0] - rs[i][1]).sort((a, b) => a - b), cut = gaps[rs.length - 420]; const o = [rs[0]]; for (let i = 1; i < rs.length; i++) { if (rs[i][0] - o[o.length - 1][1] <= cut) o[o.length - 1][1] = rs[i][1]; else o.push(rs[i]); } rs = o; }
    const speech = rs.reduce((a, r) => a + (r[1] - r[0]), 0);
    const tries = [];
    for (const reps of [1, 2]) {
        const w = reps === 1 ? w0 : w0.flatMap(x => [x, x]); if (rs.length < w.length) continue;
        let unit = Math.min(0.5, Math.max(0.12, speech / w.reduce((a, b) => a + b, 0))), res = null;
        for (let it = 0; it < 3; it++) {   // tinh chỉnh thời lượng 1 chữ theo kết quả chia
            res = runDp(rs, w, unit); if (!res) break;
            const used = res.groups.reduce((a, g) => a + (g[1] - g[0]), 0), nu = used / w.reduce((a, b) => a + b, 0);
            if (Math.abs(nu - unit) < 0.01) break; unit = Math.min(0.5, Math.max(0.12, nu));
        }
        if (res) tries.push({ reps, res, unit, w, per: res.cost / w.length });
    }
    if (!tries.length) return null;
    // đọc 2 lần chỉ được chọn khi "hợp lý hơn hẳn" (tránh nhận nhầm)
    let best = tries[0]; const two = tries.find(t => t.reps === 2); if (two && two.per < best.per * 0.6) best = two;
    // đọc 2 lần: chỉ phát lần đọc đầu của mỗi dòng
    const gw = best.reps === 2 ? best.res.groups.filter((_, i) => i % 2 === 0) : best.res.groups;
    const segs = gw.map(x => [x[0], x[1]]).slice(skip);
    // độ tin cậy: sai lệch độ dài so với số chữ + độ rộng khoảng lặng ở ranh giới
    let err = 0, gapSum = 0, gapN = 0;
    gw.forEach((x, i) => { const e = w0[i] * best.unit, d = x[1] - x[0]; err += Math.min(1.5, Math.abs(d - e) / (e + SLACK)); if (i > 0) { gapSum += Math.max(0, x[0] - gw[i - 1][1]); gapN++; } });
    const avgErr = err / gw.length, avgGap = gapN ? gapSum / gapN : 1;
    const conf = Math.max(0, Math.min(1, 1 - avgErr * 1.1)) * Math.max(0.3, Math.min(1, avgGap / 0.3));
    return { segs, conf: Math.round(conf * 100) / 100, reps: best.reps };
}

/**
 * Điểm cắt PHÁT cho từng đoạn: kéo dài ra một chút (không để mất âm đầu/cuối) nhưng KHÔNG bao giờ lấn sang từ bên cạnh.
 * Trả [[bắt đầu, kết thúc]...] cùng độ dài với segs.
 */
export function clipBounds(segs, total = Infinity, padBefore = 0.07, padAfter = 0.14) {
    return segs.map((s, i) => {
        const prevEnd = i > 0 ? segs[i - 1][1] : 0, nextStart = i + 1 < segs.length ? segs[i + 1][0] : total;
        const gapBefore = Math.max(0, s[0] - prevEnd), gapAfter = Math.max(0, nextStart - s[1]);
        // chia khoảng lặng giữa 2 từ: phần của mình tối đa pad và không quá 45% khoảng lặng
        const a = s[0] - Math.min(padBefore, gapBefore * 0.45), b = s[1] + Math.min(padAfter, gapAfter * 0.55);
        return [Math.max(0, a), Math.min(total, b)];
    });
}
