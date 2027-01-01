// Lấy ID video từ mọi kiểu link YouTube phổ biến (watch?v=, youtu.be/, shorts/, embed/)
export const extractYouTubeId = (url) => {
    if (!url) return null;
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{11})/
    ];
    for (const p of patterns) { const m = url.match(p); if (m) return m[1]; }
    return null;
};
export const shuffleArray = (array) => { let res = [...array]; for (let i = res.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [res[i], res[j]] = [res[j], res[i]]; } return res; };

// 🆕 TÁCH RIÊNG bộ phân tích cú pháp văn bản đề thi thành hàm dùng chung (dùng khi TẠO Bí Tịch mới
// VÀ khi THÊM câu hỏi bằng cách dán văn bản trong màn hình CHỈNH SỬA ẢI) - tránh lặp code 2 nơi.
// Hỗ trợ 3 kiểu câu hỏi:
// - Mặc định (1 đáp án): "Đáp án: A"
// - Nhiều ý đúng/sai (dạng đề Vật Lý/Hoá mới): "Đáp án: A,C" (liệt kê từ 2 chữ cái trở lên)
// - Điền số (câu tính toán, KHÔNG cần liệt kê A/B/C/D): chỉ ghi thẳng "Đáp án: 12.5"
// Dòng đáp án. "DA/ĐA" phải có dấu phân cách hoặc chữ cái/số theo sau, để câu đề "Dao động…", "Da là…" không bị nuốt.
export const ANSWER_LINE = /^(?:Đáp án|(?:DA|ĐA)(?=\s*(?:[:：.]|$)|\s+(?:[A-F](?!\p{L})|-?\d)))[\s:：.]*/iu;
// Dòng phương án / đáp án / lời giải: có dấu "?" cũng KHÔNG phải câu hỏi mới.
export const isNotStem = (line) => /^[A-F]\s*[.:)]/i.test(line) || ANSWER_LINE.test(line) || /^(Trả lời|Lời giải)\s*[:：]/iu.test(line);
// Chữ cái đáp án: chỉ lấy danh sách đứng đầu ("A, C", "AC", "A và C"); "B. Cao nguyên" là B, không phải A,B,C.
const answerLetters = (rest) => {
    const head = rest.match(/^(?:[A-D]{1,4}(?![\p{L}\p{N}])[\s,;+&\/–-]*(?:(?:và|and)(?!\p{L})\s*)?)+/iu);
    const src = head ? head[0].replace(/và|and/giu, ' ') : (rest.match(/(?<![\p{L}\p{N}])[A-D](?![\p{L}\p{N}])/giu) || []).join('');
    return [...new Set((src.match(/[A-D]/gi) || []).map(l => l.toUpperCase()))];
};

export const confirmMissingAnswers = (list) => !list.missing.length || window.confirm(`${list.missing.length} câu không đọc được đáp án (câu ${list.missing.slice(0, 10).join(', ')}${list.missing.length > 10 ? '…' : ''}) nên đang mặc định là A.\nBấm OK để vẫn lưu, Huỷ để quay lại sửa.`);

export const parseRawQuizText = (rawQuizText) => {
    const questionList = []; let currentQuestion = null;
    const canPush = (q) => q && (q.o.length >= 2 || q.type === 'numeric');
    // inStem: câu chưa gặp phương án/đáp án nào -> dòng tiếp theo vẫn là đề (vd đoạn thông tin của câu Đúng/Sai)
    let inStem = false, numbered = false;
    const answered = new WeakSet(); // câu đọc được đáp án thật (còn lại đang mặc định A)
    (rawQuizText || '').split('\n').map(line => line.trim()).filter(Boolean).forEach(line => {
        const hasNo = /^(Câu|Bài|Q)\s*\d+/i.test(line);
        if (hasNo || (line.includes('?') && !isNotStem(line) && !(inStem && numbered))) { // đoạn thông tin có dấu "?" không tự thành câu mới
            inStem = true; numbered = hasNo;
            if (canPush(currentQuestion)) questionList.push(currentQuestion);
            currentQuestion = { q: line.replace(/^(Câu|Bài|Q)\s*\d+[\.\:\s\-]*/i,'').trim(), o: [], c: 0, type: 'single' };
        } else if (/^[A-D][\.\:\)]/i.test(line)) {
            inStem = false;
            if (currentQuestion && currentQuestion.o.length < 4) { currentQuestion.o.push(line.replace(/^[A-D][\.\:\)]\s*/i,'').trim()); }
        } else if (ANSWER_LINE.test(line)) {
            inStem = false;
            if (!currentQuestion) return;
            const rest = line.replace(ANSWER_LINE, '').trim();
            const letters = answerLetters(rest);
            const tf = [...rest.matchAll(/([A-D])\s*[-:=]\s*(Đúng|Sai|Đ|S)/giu)];
            if (currentQuestion.o.length > 0 && tf.length >= 2) {
                // "A-Đ, B-S..." -> chỉ các ý ĐÚNG được chọn (trước đây bị tính là đúng hết)
                currentQuestion.type = 'multi';
                currentQuestion.c = tf.filter(m => /^đ/iu.test(m[2])).map(m => m[1].toUpperCase().charCodeAt(0) - 65);
                answered.add(currentQuestion);
            } else if (currentQuestion.o.length > 0 && letters.length >= 2) {
                currentQuestion.type = 'multi';
                currentQuestion.c = letters.map(l => l.charCodeAt(0) - 65).sort((a,b) => a - b);
                answered.add(currentQuestion);
            } else if (currentQuestion.o.length > 0 && letters.length === 1) {
                currentQuestion.type = 'single';
                currentQuestion.c = letters[0].charCodeAt(0) - 65;
                answered.add(currentQuestion);
            } else {
                const numMatch = rest.replace(/,/g, '.').match(/-?\d+(\.\d+)?/);
                if (numMatch) { currentQuestion.type = 'numeric'; currentQuestion.c = numMatch[0]; answered.add(currentQuestion); }
            }
        } else if (inStem && !/^(Trả lời|Lời giải)\s*[:：]/iu.test(line)) {
            currentQuestion.q = [currentQuestion.q, line].filter(Boolean).join('\n');
        }
    });
    if (canPush(currentQuestion)) questionList.push(currentQuestion);
    // Số thứ tự các câu thiếu đáp án; không liệt kê (non-enumerable) nên không bị lưu vào dữ liệu.
    Object.defineProperty(questionList, 'missing', { value: questionList.map((q, i) => (answered.has(q) ? 0 : i + 1)).filter(Boolean) });
    return questionList;
};

// 🆕 Nén 1 file ảnh thành chuỗi base64 (JPEG, tối đa 900px chiều dài cạnh lớn nhất) để đính kèm
// vào câu hỏi (ảnh sơ đồ, đồ thị...) mà không làm phình quá to dữ liệu lưu trên Firestore.
export const compressImageFile = (file, maxDim = 900, quality = 0.72) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh'));
    reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Ảnh bị lỗi hoặc không đúng định dạng'));
        img.onload = () => {
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
                if (width >= height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
                else { width = Math.round(width * (maxDim / height)); height = maxDim; }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width; canvas.height = height;
            canvas.getContext('2d').drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
});

// 🆕 SỬA LỖI HIỂN THỊ KÝ TỰ TOÁN/LÝ TỪ AI: Gemini đôi khi trả về công thức bằng cú pháp LaTeX
// (\pi, \frac{a}{b}, \(...\), $...$) hoặc bằng bộ ký tự Unicode "in nghiêng/đậm" đặc biệt (Mathematical
// Alphanumeric Symbols, ví dụ 𝑥, 𝐴) mà rất nhiều máy/phông không hiển thị được, hiện ra toàn ô vuông
// hoặc ký tự lạ. Hàm này chuẩn hoá lại về chữ/ký hiệu Unicode thông thường, hiển thị được trên mọi máy.
export const sanitizeAiMathText = (text) => {
    if (!text) return text;
    // Chuyển chữ Toán in nghiêng/đậm Unicode đặc biệt (𝑥,𝐴,𝜋...) về chữ cái/số bình thường
    let s = String(text).normalize('NFKD');
    // Bỏ dấu phân cách công thức kiểu LaTeX: \( \) \[ \] $$ $
    s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$|\$/g, '');
    // Quy đổi 1 số lệnh Hy Lạp/ký hiệu LaTeX phổ biến sang ký hiệu Unicode thường gặp
    const latexMap = [
        [/\\pi/g, 'π'], [/\\omega/g, 'ω'], [/\\theta/g, 'θ'], [/\\alpha/g, 'α'], [/\\beta/g, 'β'],
        [/\\gamma/g, 'γ'], [/\\Delta/g, 'Δ'], [/\\delta/g, 'δ'], [/\\lambda/g, 'λ'], [/\\mu/g, 'μ'],
        [/\\varphi/g, 'φ'], [/\\phi/g, 'φ'], [/\\Sigma/g, 'Σ'], [/\\sigma/g, 'σ'], [/\\infty/g, '∞'],
        [/\\leq/g, '≤'], [/\\geq/g, '≥'], [/\\approx/g, '≈'], [/\\neq/g, '≠'], [/\\times/g, '×'],
        [/\\cdot/g, '·'], [/\\pm/g, '±'], [/\\rightarrow/g, '→'], [/\\to/g, '→'], [/\\sqrt/g, '√'],
        [/\\Omega/g, 'Ω'], [/\\circ/g, '°'],
    ];
    latexMap.forEach(([re, val]) => { s = s.replace(re, val); });
    // \frac{a}{b} -> (a)/(b)
    s = s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '($1)/($2)');
    // ^{...} và _{...} -> ^(...) và _(...)
    s = s.replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/_\{([^{}]*)\}/g, '_($1)');
    // dọn dấu { } LaTeX còn sót lại + dấu \ thừa trước chữ cái
    s = s.replace(/[{}]/g, '').replace(/\\(?=[a-zA-Z])/g, '');
    return s;
};
