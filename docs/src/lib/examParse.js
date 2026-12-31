// Tách đề chuẩn "PART / Passage / Question N. / A. B. C. D." bằng quy tắc (không nhờ AI đoán cấu trúc), AI chỉ giải đáp án theo lô.
import { geminiGenerateContent } from './gemini.js';

const Q = /^(?:Question|Câu|Blank)\s*(\d+)\s*[.:]?\s*(?:\[(?:NB|TH|VD|VDC)\])?\s*(.*)$/;
const P = /^Passage\s+(\d+)\b/;
// Tách "A. x   B. y   C. z" theo đúng thứ tự chữ cái (kể cả bị dính như "ConferenceD. ...").
function splitOpts(line, from) {
    const out = []; let rest = line.replace(/^[A-F]\s*[.)]\s*/, ''), code = from + 1, k;
    while (code <= 70 && (k = rest.search(new RegExp(String.fromCharCode(code) + '\\.(?:\\s|(?=[a-z]))'))) >= 0) { out.push(rest.slice(0, k)); rest = rest.slice(k + 2).trimStart(); code++; }
    return out.concat(rest).map(x => x.trim()).filter(Boolean);
}

export function parseExam(text) {
    const lines = String(text || '').replace(/\r/g, '').replace(/^((?:Read|Mark|Listen|Choose|Đọc)\b.*?)\s(?=Passage \d+ \(|Question 1\b[.:\s]*\[)/gm, '$1\n').split(/\n/).map(s => s.trim()).filter(Boolean);
    const sets = [], tapes = {};
    let set = null, intro = '', passage = [], script = [], inScript = false, q = null, pno = 0, appendix = false;
    const close = () => {
        if (q && set && q.o.length >= 2) set.questions.push({ stem: q.stem.join('\n'), o: q.o, passage: passage.join('\n'), transcript: script.join('\n'), intro, pno: q.pno, listen: set.listen });
        q = null;
    };
    for (const line of lines) {
        let m;
        if (/^APPENDIX|^TAPESCRIPTS?\b/i.test(line)) { close(); appendix = true; pno = 0; continue; }
        if (appendix) { if ((m = line.match(P))) pno = +m[1]; else if (pno) (tapes[pno] = tapes[pno] || []).push(line); continue; }
        if (/^(PART|PHẦN)\s+[\dIVX]+/.test(line)) { close(); set = { title: line, questions: [], listen: /LISTENING|NGHE/i.test(line) }; sets.push(set); intro = ''; passage = []; script = []; pno = 0; inScript = false; continue; }
        if (!set) { if (!Q.test(line)) continue; set = { title: 'Câu hỏi', questions: [], listen: false }; sets.push(set); }
        if ((m = line.match(P))) { close(); pno = +m[1]; passage = set.listen ? [] : [line]; script = []; inScript = false; continue; }
        if (/^Transcript\s*:?$/i.test(line)) { inScript = true; continue; }
        if ((m = line.match(Q))) { close(); inScript = false; let rest = m[2].replace(/^:\s*/, ''); const inline = /^A\s*[.)]\s.*B\.\s/.test(rest);
            q = { stem: rest && !inline ? [rest] : [], o: inline ? splitOpts(rest, 65) : [], no: m[1], pno }; if (inline && passage.length) q.stem = ['Chỗ trống (' + m[1] + ')']; if (/^Blank/.test(line)) q.stem.unshift('Chỗ trống (' + m[1] + ')'); continue; }
        // Word đánh số tự động làm mất chữ "Question": dòng đủ A. B. đứng một mình trong bài đọc = một chỗ trống.
        if (passage.length && !set.listen && /^A\s*[.)]\s.*B\.\s/.test(line) && (!q || q.o.length >= 2)) { const n = (q && q.pno === pno ? +q.no : 0) + 1; close(); q = { stem: ['Chỗ trống (' + n + ')'], o: [], no: n, pno }; }
        const letter = q && (line.match(/^([A-F])\s*[.)]\s+/) || [])[1];
        if (letter && letter.charCodeAt(0) === 65 + q.o.length) { q.o.push(...splitOpts(line, letter.charCodeAt(0))); continue; }
        if (/^(Read|Mark|Listen|Choose|Đọc|Chọn)\b/.test(line) && (!q || q.o.length >= 2)) { close(); intro = line; continue; }
        if (q && !q.o.length) q.stem.push(line);
        else if (inScript) script.push(line);
        else if (pno && !set.listen) { close(); passage.push(line); }
    }
    close();
    sets.forEach(s => s.questions.forEach(x => { if (x.listen && !x.transcript && tapes[x.pno]) x.transcript = tapes[x.pno].join('\n'); }));
    return sets.filter(s => s.questions.length);
}

/** AI chọn đáp án theo lô 30 câu. Câu AI không trả lời thì BỎ (không bao giờ mặc định A). */
export async function solveExam(apiKey, sets, onProgress) {
    sets.forEach(s => { if (/GRAMMAR|NGỮ PHÁP/i.test(s.title)) s.questions.forEach(x => { x.gr = true; }); });
    const all = sets.flatMap(s => s.questions), ans = new Map();
    let error = null, finished = 0;
    const chunks = []; for (let i = 0; i < all.length; i += 30) chunks.push(i);
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const run = async (i) => {
        const seen = new Set();
        const body = all.slice(i, i + 30).map((x, k) => {
            const ctx = x.transcript || x.passage, head = ctx && !seen.has(ctx) ? '\n--- TEXT ---\n' + ctx + '\n--- END TEXT ---\n' : ''; seen.add(ctx);
            return head + '#' + (i + k) + (x.gr ? ' [GRAMMAR]' : '') + ' ' + (x.intro ? '(' + x.intro + ') ' : '') + x.stem + '\n' + x.o.map((o, j) => j + ') ' + o).join('\n');
        }).join('\n\n');
        const prompt = 'Giải đề tiếng Anh. Mỗi câu có số #id và các lựa chọn đánh số từ 0. Trả về JSON [{"id":0,"c":0,"exp":"giải thích rất ngắn bằng tiếng Việt"}]. Riêng câu có nhãn [GRAMMAR] thêm "s":"công thức cấu trúc ngữ pháp kèm cách dùng ngắn gọn bằng tiếng Việt" và "vd":"1 câu ví dụ tiếng Anh KHÁC câu hỏi, kèm nghĩa tiếng Việt".\n\n' + body;
        for (let attempt = 0; attempt < 3; attempt++) { // lỗi mạng / quá tải tạm thời: thử lại, không bỏ cả ải
            try {
                const data = await geminiGenerateContent(apiKey, [{ text: prompt }], false, { responseMimeType: 'application/json' });
                JSON.parse(String(data.candidates?.[0]?.content?.parts?.[0]?.text || '[]').replace(/```json|```/g, '')).forEach(r => ans.set(Number(r.id), r));
                return;
            } catch (e) { error = e; if (attempt < 2) await wait(1500 * (attempt + 1) ** 2); }
        }
        throw error;
    };
    const queue = [...chunks];
    // 3 lô chạy song song cho nhanh; lô nào hỏng thì các lô khác vẫn giữ kết quả.
    await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
        while (queue.length) { const i = queue.shift(); try { await run(i); error = null; } catch (e) { error = e; } finished = Math.min(all.length, finished + 30); onProgress && onProgress(finished, all.length); }
    }));
    let n = 0;
    const out = sets.map(s => ({ title: s.title, track: '', questions: s.questions.map(x => {
        const r = ans.get(n++); if (!r || x.o[r.c] === undefined) return null;
        const q = (x.passage ? x.passage + '\n\n' : x.intro && !x.stem ? x.intro + '\n' : '') + (x.listen ? '🎧 ' : '') + x.stem;
        return { ...(x.gr && r.s ? { gram: { s: String(r.s), vd: String(r.vd || '') } } : {}), q: q.trim(), o: x.o, c: Number(r.c), type: 'single', exp: String(r.exp || ''), ...(x.transcript ? { transcript: x.transcript } : {}) };
    }).filter(Boolean) })).filter(s => s.questions.length);
    return { sets: out, total: all.length, solved: out.reduce((a, s) => a + s.questions.length, 0), error };
}

/** Chia 1 Unit thành các ĐỀ: mỗi đề `perVocab` câu từ vựng, các phần còn lại chia đều theo số đề;
 *  bài có đoạn văn (điền từ, đọc hiểu, nghe) giữ nguyên cả đoạn trong cùng 1 đề. */
export function buildExams(sets, perVocab = 10) {
    const vi = sets.findIndex(s => /VOCAB|TỪ VỰNG/i.test(s.title));
    const n = Math.max(1, vi >= 0 ? Math.ceil(sets[vi].questions.length / perVocab) : 10);
    const exams = Array.from({ length: n }, () => []);
    sets.forEach((s, si) => {
        const groups = [], idx = new Map();
        s.questions.forEach(q => {
            const grouped = q.pno && (q.passage || q.listen);
            if (!grouped) return groups.push([q]);
            const k = String(q.pno); if (!idx.has(k)) { idx.set(k, []); groups.push(idx.get(k)); } idx.get(k).push(q);
        });
        const per = si === vi ? perVocab : Math.max(1, Math.ceil(groups.length / n));
        groups.forEach((g, i) => { const e = Math.floor(i / per); if (e < n) { const part = exams[e].find(p => p.si === si) || (exams[e].push({ si, title: s.title, questions: [] }), exams[e][exams[e].length - 1]); part.questions.push(...g); } });
    });
    return exams.map(parts => parts.map(({ title, questions }) => ({ title, track: '', questions })));
}
