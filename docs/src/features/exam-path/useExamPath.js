import { computeTopicMastery } from '../../lib/progress.js';
import { geminiGenerateContent } from '../../lib/gemini.js';
import { safeUserUpdate } from '../../lib/userData.js';
import { shortErr } from '../../lib/format.js';
import { SRS } from '../../lib/srs.js';
import { openPdf, extractPdfText, ocrPdfPages, buildOcrPrompt, isLikelyScanned, PDF_LIMITS } from '../../lib/pdfText.js';
import { newPageToken, pagePut, pageGet, pagesDeleteToken } from '../../lib/textbookPages.js';
import { AUDIO_LIMITS, isAudioFile, matchByName, buildAudioMatchPrompt, parseAudioMatchJson, briefOf, audioKey, audioPut, audioGet, audioDelete, newAudioId } from '../../lib/textbookAudio.js';
import { TEXTBOOK_LIMITS, cleanText } from '../../lib/textbook.js';
import { buildNodesFromQuestions, tagNodeTopicsWithAI, generateSubjectPathWithAI, generateTextbookPathWithAI, buildSaveEntry, EXAM_PATH_SAVE_MAX, upsertSave } from './examPathHelpers.js';

const { useState, useRef, useMemo } = React;

export function useExamPath({ core, audio, gemini }) {
    const { allUsers, syncUserData, user } = core;
    const { playSfx } = audio;
    const { anyGeminiKey } = gemini;
    // ============================================================
    // 🗺️ TU LUYỆN CHI LỘ (LUYỆN THI): toàn bộ state riêng cho tính năng lộ trình luyện thi có
    // sơ đồ cây (Đạo Đồ) kiểu Duolingo + Bát Quái Đồ (biểu đồ mạng nhện phân tích thực lực) +
    // Đạo Hữu Bảng (BXH thời gian luyện thi trong ngày, 4h00-23h00) + Bảng Phong Thưởng.
    // ============================================================
    const [examPathTab, setExamPathTab] = useState('TREE'); // 'TREE' | 'RADAR' | 'BOARD' | 'REWARDS'
    const [examPathWizMode, setExamPathWizMode] = useState('library'); // 'library' = từ Bí Tịch đã tải lên | 'subjects' = theo môn học cụ thể
    const [examPathWizDays, setExamPathWizDays] = useState(7);
    const [examPathWizDifficulty, setExamPathWizDifficulty] = useState('normal');
    const [examPathWizLibId, setExamPathWizLibId] = useState('');
    const [examPathWizSubjects, setExamPathWizSubjects] = useState([]); // mảng tên môn đã chọn/gõ
    const [examPathWizSubjectInput, setExamPathWizSubjectInput] = useState('');
    const [examPathGenerating, setExamPathGenerating] = useState(false);
    // 📘 Chế độ 'textbook': tải giáo trình (.txt/.docx/dán tay) -> AI chia ngày + soạn bài + câu hỏi
    const [examPathTbText, setExamPathTbText] = useState('');
    const [examPathTbTitle, setExamPathTbTitle] = useState('');
    const [examPathTbFileName, setExamPathTbFileName] = useState('');
    const [examPathTbMakeDeck, setExamPathTbMakeDeck] = useState(true); // tự tạo bộ Flashcard cho AI Sư Phụ từ từ vựng giáo trình
    const [examPathAudioMsg, setExamPathAudioMsg] = useState(''); // tiến độ/kết quả gắn audio
    const [examPathTbAudio, setExamPathTbAudio] = useState([]);   // audio chọn SẴN cùng lúc với giáo trình: tự gắn vào đúng ngày ngay khi tạo xong Đạo Lộ
    const [examPathTbReading, setExamPathTbReading] = useState(''); // tiến độ đọc PDF/OCR
    const [examPathTbPageCount, setExamPathTbPageCount] = useState(0); // số ảnh trang sách đã lưu (từ PDF) để học song song với từ vựng
    const tbPagesRef = useRef(null);      // { token, texts:[chữ từng trang] } của PDF đang chọn
    const tbCancelRef = useRef(false);    // người dùng bấm "Dừng đọc"
    const clearTbPages = () => { const t = tbPagesRef.current; if (t && t.token) pagesDeleteToken(t.token).catch(() => {}); tbPagesRef.current = null; setExamPathTbPageCount(0); };
    const cancelTbReading = () => { tbCancelRef.current = true; };
    const [examPathTbProgress, setExamPathTbProgress] = useState(null); // { done, total } khi AI đang soạn từng ngày
    const [examPathActiveNodeId, setExamPathActiveNodeId] = useState(null); // node đang luyện (để trả điểm/tiến độ đúng chỗ khi vượt Ải)
    const [examPathViewNode, setExamPathViewNode] = useState(null); // node đang xem trước khi bấm "VÀO ẢI"
    const [examPathRadarAdvice, setExamPathRadarAdvice] = useState('');
    const [examPathRadarLoading, setExamPathRadarLoading] = useState(false);
    const [examPathRewardModal, setExamPathRewardModal] = useState(null); // { rank, titleName } - hiện sau khi Đạo Hữu Bảng chốt ngày
    const [examPathTimeLeftStr, setExamPathTimeLeftStr] = useState('Đang tính toán...');
    const [examPathWindowOpen, setExamPathWindowOpen] = useState(true); // có đang trong khung giờ 4h00-23h00 để tính điểm hay không
    // 🆕 SỬA HIỂU LẦM "BXH KHÔNG LÊN DÙ ĐÃ HỌC": true/false = lượt luyện thi Đạo Lộ vừa xong CÓ/
    // KHÔNG được cộng vào Đạo Hữu Bảng hôm nay (do ngoài khung giờ 4h-23h), null = lượt vừa rồi
    // không thuộc Đạo Lộ nên không liên quan. Hiện rõ ở màn RESULT thay vì im lặng khiến người
    // dùng tưởng bảng xếp hạng bị lỗi.
    const [examPathLastRunCounted, setExamPathLastRunCounted] = useState(null);
    // 🆕 BÙA NHÂN ĐÔI (x2_card) BẢN MỚI: chuỗi đếm ngược hiệu lực còn lại của lượt kích hoạt x2
    // hiện tại (rỗng nếu không có hiệu lực) - tính trong cùng vòng lặp 1 giây với các đếm ngược
    // mùa giải khác ở dưới, xem chỗ setX2BoostTimeLeftStr.
    const [x2BoostTimeLeftStr, setX2BoostTimeLeftStr] = useState('');
    const [showVictoryFx, setShowVictoryFx] = useState(false); // bật/tắt hiệu ứng pháo hoa CSS khi Chiến Thắng lớn
    // 🆕 SỬA "ĐOẠN KẾT CHƯA HOÀN THIỆN": trước đây hoàn thành TOÀN BỘ Đạo Lộ chỉ có 4 giây pháo hoa
    // rồi về thẳng màn RESULT bình thường của Ải cuối - không khác gì hoàn thành 1 Ải lẻ, không có
    // cảm giác "đã xong cả hành trình". Nay thêm hẳn 1 modal tổng kết riêng, ở lại tới khi người
    // dùng tự bấm đóng, thay vì chỉ thoáng qua rồi mất.
    const [examPathFinaleInfo, setExamPathFinaleInfo] = useState(null); // { title, totalNodes, days } hoặc null
    const examPathDailyMetaRef = useRef({ nextReset: null });
    const examPathNodeStartRef = useRef(null); // mốc thời gian bắt đầu luyện 1 Ải trong Đạo Lộ - dùng tính "thời gian luyện thi" cho Đạo Hữu Bảng
    // Điều phối chính: đọc lựa chọn từ Nghi Thức Khai Mở (wizard state), gọi đúng hàm sinh Đạo Đồ
    // rồi lưu thẳng vào user.examPath trên Firestore.
    // Đọc tệp giáo trình tại máy (không gửi đi đâu): .txt/.md/.csv đọc thẳng, .docx qua mammoth.
    const handleTextbookFile = (e) => {
        const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
        const ext = (f.name.split('.').pop() || '').toLowerCase();
        if (ext === 'pdf' ? f.size > PDF_LIMITS.maxFileBytes : f.size > TEXTBOOK_LIMITS.maxFileBytes) { playSfx('FAIL'); return alert('Tệp quá lớn (' + (f.size / 1048576).toFixed(0) + ' MB) so với bộ nhớ app cho phép. Hãy tách giáo trình thành các phần nhỏ hơn.'); }
        const done = (raw) => {
            const txt = cleanText(raw);
            if (txt.length < 200) { playSfx('FAIL'); return alert('Không đọc được đủ nội dung chữ trong tệp này (cần ít nhất ~200 ký tự). Nếu là file scan/ảnh, hãy dùng bản có chữ.'); }
            setExamPathTbText(txt.slice(0, TEXTBOOK_LIMITS.maxChars)); setExamPathTbFileName(f.name);
            setExamPathTbTitle(t => t || f.name.replace(/\.[^.]+$/, '').slice(0, 60)); playSfx('SUCCESS');
            if (txt.length > TEXTBOOK_LIMITS.maxChars) alert('Giáo trình dài hơn ' + TEXTBOOK_LIMITS.maxChars.toLocaleString('vi-VN') + ' ký tự nên chỉ đọc phần đầu. Phần còn lại hãy tải thành Đạo Lộ riêng.');
        };
        const r = new FileReader(); r.onerror = () => { playSfx('FAIL'); alert('Không đọc được tệp này.'); };
        if (ext === 'pdf') {   // PDF: đọc chữ ngay trên máy (pdf.js) + lưu ảnh từng trang; PDF scan/ảnh → AI (Gemini) đọc TỪNG ĐỢT 4 trang nên không giới hạn dung lượng
            (async () => {
                const token = newPageToken(); let savedImgs = 0, pdfDoc = null; tbCancelRef.current = false;
                const onPageImage = (n, blob) => { pagePut(token, n, blob).then(() => { savedImgs++; }).catch(() => {}); };
                const retryAI = async (fn) => { let last; for (let k = 0; k < 3; k++) { try { return await fn(); } catch (e) { last = e; if (tbCancelRef.current) break; await new Promise(r => setTimeout(r, 2500 * (k + 1))); } } throw last; };
                try {
                    setExamPathTbReading('Đang đọc PDF…');
                    pdfDoc = await openPdf(await f.arrayBuffer());   // mở 1 lần, dùng cho dò + đọc chính (pdf.js không cho mở lại cùng 1 buffer)
                    const probe = await extractPdfText(pdfDoc, { maxPages: 5, maxChars: 1e9 });   // dò nhanh 5 trang đầu xem có chữ không
                    let res;
                    if (!isLikelyScanned(probe.text)) {
                        res = await extractPdfText(pdfDoc, { maxChars: TEXTBOOK_LIMITS.maxChars, onPageImage, shouldStop: () => tbCancelRef.current, onProgress: (p, t) => setExamPathTbReading('Đang đọc PDF… trang ' + p + '/' + t) });
                    } else {
                        if (!anyGeminiKey) throw new Error('PDF này là bản scan/ảnh (không có chữ để đọc). Hãy nhập API Key Gemini (mục Học Qua Video) để AI đọc chữ, hoặc dùng PDF có chữ.');
                        const pagesToDo = Math.min(probe.pages, PDF_LIMITS.maxPages), calls = Math.ceil(pagesToDo / PDF_LIMITS.ocrBatchPages);
                        if (pagesToDo > 40 && !(await askConfirm('PDF scan ' + probe.pages + ' trang. AI sẽ đọc từng đợt ' + PDF_LIMITS.ocrBatchPages + ' trang (~' + calls + ' lượt gọi, khoảng ' + Math.max(1, Math.round(calls * 0.3)) + ' phút trở lên) và dừng sớm khi đủ ' + TEXTBOOK_LIMITS.maxChars.toLocaleString('vi-VN') + ' ký tự. Bạn có thể bấm “Dừng đọc” bất cứ lúc nào. Tiếp tục?'))) { setExamPathTbReading(''); return; }
                        res = await ocrPdfPages(pdfDoc, (imgs, first, n) => retryAI(async () => {
                            const data = await geminiGenerateContent(anyGeminiKey, [{ text: buildOcrPrompt(first, n) }, ...imgs.map(im => ({ inline_data: { mime_type: im.mime, data: im.data } }))]);
                            return (data.candidates?.[0]?.content?.parts || []).map(x => x.text || '').join('\n');
                        }), { maxChars: TEXTBOOK_LIMITS.maxChars, onPageImage, shouldStop: () => tbCancelRef.current, onProgress: (p, t) => setExamPathTbReading('AI đang đọc trang sách… ' + p + '/' + t + ' (bấm “Dừng đọc” để dùng phần đã đọc)') });
                    }
                    const pageTexts = res.pageTexts.map(cleanText);
                    await new Promise(r => setTimeout(r, 150));   // chờ các ảnh trang cuối ghi xong
                    done(pageTexts.join('\n\n'));
                    clearTbPages(); tbPagesRef.current = { token, texts: pageTexts }; setExamPathTbPageCount(savedImgs);
                    if (res.truncated) alert((tbCancelRef.current ? 'Đã dừng đọc theo yêu cầu; dùng phần đã đọc (' + pageTexts.length + ' trang).' : 'Sách dài nên chỉ đọc phần đầu (' + pageTexts.length + '/' + res.pages + ' trang, tối đa ' + TEXTBOOK_LIMITS.maxChars.toLocaleString('vi-VN') + ' ký tự). Phần còn lại hãy tải thành Đạo Lộ riêng.'));
                } catch (err) { pagesDeleteToken(token).catch(() => {}); playSfx('FAIL'); alert('Không đọc được PDF: ' + shortErr((err && err.message) || String(err))); }
                finally { try { pdfDoc && pdfDoc.destroy && pdfDoc.destroy(); } catch (e) {} setExamPathTbReading(''); tbCancelRef.current = false; }
            })();
        } else if (ext === 'docx') {
            clearTbPages();
            if (typeof mammoth === 'undefined') return alert('Thư viện đọc Word chưa tải xong, thử lại sau ít giây.');
            r.onload = ev => mammoth.extractRawText({ arrayBuffer: ev.target.result }).then(res => done(res.value)).catch(() => { playSfx('FAIL'); alert('Không đọc được tệp Word này.'); });
            r.readAsArrayBuffer(f);
        } else if (['txt', 'md', 'csv', 'tsv', 'text', ''].includes(ext)) { r.onload = ev => done(String(ev.target.result || '')); r.readAsText(f, 'utf-8'); }
        else { playSfx('FAIL'); alert('Định dạng .' + ext + ' chưa hỗ trợ. Dùng .pdf, .txt, .md hoặc .docx.'); }
    };
    // Lưu từ vựng giáo trình thành bộ thẻ Flashcard (cùng kho với AI Sư Phụ / Đại Đạo Ôn Tập). Trả chuỗi thông báo.
    const saveVocabDeck = (name, lang, items) => {
        try {
            if (!items.length) return 'Giáo trình này chưa nhận diện được từ vựng nào nên không tạo bộ thẻ.';
            if (!SRS.ready()) return 'Kho thẻ chưa sẵn sàng, bạn có thể thêm bộ thẻ sau.';
            if (SRS.stats().total + items.length > 4000) return 'Kho thẻ gần đầy (tối đa 4000 thẻ) nên chưa tạo bộ thẻ.';
            const r = SRS.addDeck({ name: String(name).slice(0, 60), lang, mode: 'BOTH' }, items);
            return r && r.id ? 'Đã tạo bộ thẻ "' + String(name).slice(0, 60) + '" (' + r.added + ' thẻ mới) - vào AI Sư Phụ để luyện gõ & ôn cách quãng.' : 'Các từ này đã có sẵn trong bộ thẻ khác của bạn.';
        } catch (e) { return 'Chưa tạo được bộ thẻ: ' + shortErr(e.message); }
    };
    // 🎧 GẮN AUDIO: chọn nhiều tệp -> khớp theo tên tệp (第3课 / Bài 3 / Day 3...) -> tệp chưa khớp thì nhờ AI NGHE rồi chọn ngày.
    // Tệp âm thanh lưu trên máy này (IndexedDB); hồ sơ chỉ giữ tên/dung lượng. forceNodeId: gắn thẳng vào 1 Ải (từ khung chi tiết Ải).
    const guessMime = (f) => f.type || ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg' }[(f.name.split('.').pop() || '').toLowerCase()] || 'audio/mpeg');
    const fileToBase64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được tệp')); r.readAsDataURL(f); });
    const attachAudioFiles = async (fileList, forceNodeId, epOverride) => {
        const ep = epOverride || user.examPath; if (!ep || !ep.active) return '';
        const files = Array.from(fileList || []); if (!files.length) return '';
        const pathId = ep.createdAt, added = {}, report = { ok: [], ai: 0, skip: [] };
        const countOf = (id) => ((ep.nodes.find(n => n.id === id)?.audio || []).length) + (added[id] || []).length;
        for (let i = 0; i < files.length; i++) {
            const f = files[i]; setExamPathAudioMsg('Đang xử lý ' + (i + 1) + '/' + files.length + ': ' + f.name);
            if (!isAudioFile(f)) { report.skip.push(f.name + ' (không phải âm thanh)'); continue; }
            if (f.size > AUDIO_LIMITS.maxFileBytes) { report.skip.push(f.name + ' (quá ' + Math.round(AUDIO_LIMITS.maxFileBytes / 1048576) + ' MB)'); continue; }
            let nodeId = forceNodeId || matchByName(f.name, ep.nodes).nodeId, how = forceNodeId ? 'chọn tay' : 'tên tệp';
            if (!nodeId && anyGeminiKey && f.size <= AUDIO_LIMITS.maxAiBytes) {
                try {
                    const data = await geminiGenerateContent(anyGeminiKey, [{ text: buildAudioMatchPrompt(briefOf(ep.nodes)) }, { inline_data: { mime_type: guessMime(f), data: await fileToBase64(f) } }]);
                    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    const m = parseAudioMatchJson(raw, ep.nodes.filter(n => n.type === 'lesson').map(n => n.day));
                    if (m.day) { nodeId = ep.nodes.find(n => n.type === 'lesson' && n.day === m.day)?.id; how = 'AI nghe'; report.ai++; }
                } catch (e) { /* AI lỗi -> để ở danh sách chưa gắn được */ }
            }
            if (!nodeId) { report.skip.push(f.name + (f.size > AUDIO_LIMITS.maxAiBytes ? ' (không khớp tên, >8 MB nên AI không nghe được)' : anyGeminiKey ? ' (AI không xác định được ngày)' : ' (không khớp tên, chưa có API Key để AI nghe)')); continue; }
            if (countOf(nodeId) >= AUDIO_LIMITS.maxPerDay) { report.skip.push(f.name + ' (ngày này đã đủ ' + AUDIO_LIMITS.maxPerDay + ' audio)'); continue; }
            try { const id = newAudioId(); await audioPut(audioKey(pathId, id), f); (added[nodeId] = added[nodeId] || []).push({ id, name: f.name.slice(0, 80), size: f.size, how }); report.ok.push(f.name + ' → Ngày ' + ep.nodes.find(n => n.id === nodeId).day + ' (' + how + ')'); }
            catch (e) { report.skip.push(f.name + ' (máy không lưu được: ' + shortErr(e.message) + ')'); }
        }
        try {
            if (Object.keys(added).length) await safeUserUpdate(user.uid, { examPath: { ...ep, nodes: ep.nodes.map(n => added[n.id] ? { ...n, audio: [...(n.audio || []), ...added[n.id]] } : n) } });
            setExamPathViewNode(v => v && added[v.id] ? { ...v, audio: [...(v.audio || []), ...added[v.id]] } : v);
            playSfx(report.ok.length ? 'SUCCESS' : 'FAIL');
            const summary = (report.ok.length ? 'Đã gắn ' + report.ok.length + ' audio' + (report.ai ? ' (' + report.ai + ' tệp do AI nghe nhận ra)' : '') + ':\n' + report.ok.join('\n') : 'Chưa gắn được audio nào.') + (report.skip.length ? '\nChưa gắn: ' + report.skip.join('; ') : '');
            setExamPathAudioMsg(summary); return summary;
        } catch (e) { playSfx('FAIL'); const m = 'Lưu liên kết audio thất bại: ' + shortErr(e.message); setExamPathAudioMsg(m); return m; }
    };
    const removeNodeAudio = async (node, audioId) => {
        const ep = user.examPath; if (!ep) return;
        try { await audioDelete(audioKey(ep.createdAt, audioId)); } catch (e) {}
        try { await safeUserUpdate(user.uid, { examPath: { ...ep, nodes: ep.nodes.map(n => n.id === node.id ? { ...n, audio: (n.audio || []).filter(a => a.id !== audioId) } : n) } }); playSfx('CLICK'); setExamPathViewNode(v => v && v.id === node.id ? { ...v, audio: (v.audio || []).filter(a => a.id !== audioId) } : v); }
        catch (e) { playSfx('FAIL'); alert('Gỡ audio thất bại: ' + shortErr(e.message)); }
    };
    const loadPageUrl = async (token, n) => { try { const b = await pageGet(token, n); return b ? URL.createObjectURL(b) : null; } catch (e) { return null; } };
    const loadAudioUrl = async (audioId) => { const ep = user.examPath; const blob = ep && await audioGet(audioKey(ep.createdAt, audioId)); return blob ? URL.createObjectURL(blob) : null; };
    const saveNodeVocabDeck = (node) => {
        const items = (node.lesson?.vocab || []).map(v => ({ original: v.original, translated: v.translated, pinyin: v.pinyin || '', example: '', pos: '' }));
        playSfx('CLICK'); alert(saveVocabDeck((user.examPath?.title || 'Giáo trình') + ' - Ngày ' + node.day, user.examPath?.lang || '', items));
    };
    const startExamPathAction = async () => {
        if (examPathWizMode === 'library' && !examPathWizLibId) { playSfx('FAIL'); return alert("Xin chọn 1 Bí Tịch đã có trong Tàng Kinh Các làm nguồn đề!"); }
        if (examPathWizMode === 'textbook' && examPathTbText.trim().length < 200) { playSfx('FAIL'); return alert('Hãy tải tệp giáo trình (.pdf/.txt/.docx) hoặc dán nội dung giáo trình vào trước!'); }
        if (examPathWizMode === 'subjects' && examPathWizSubjects.length === 0) { playSfx('FAIL'); return alert("Xin chọn hoặc nhập ít nhất 1 môn học!"); }
        if (examPathWizMode === 'subjects' && !anyGeminiKey) { playSfx('FAIL'); return alert("Chế độ 'Theo Môn Học' cần AI soạn câu hỏi mới nên bắt buộc có API Key (Gemini)! Vào mục HỌC QUA VIDEO TIÊN ÂM để nhập Key (miễn phí), hoặc chọn chế độ 'Từ Bí Tịch Có Sẵn' nếu chưa có Key."); }
        playSfx('CLICK');
        setExamPathGenerating(true);
        try {
            let nodes, title, tbMeta = null;
            if (examPathWizMode === 'library') {
                const libItem = (user.library || []).find(l => String(l.id) === String(examPathWizLibId));
                if (!libItem) throw new Error('Không tìm thấy Bí Tịch đã chọn.');
                nodes = buildNodesFromQuestions(libItem.data, examPathWizDays, examPathWizDifficulty);
                nodes = await tagNodeTopicsWithAI(nodes, anyGeminiKey);
                title = `${libItem.title}`;
            } else if (examPathWizMode === 'textbook') {
                title = (examPathTbTitle || '').trim() || 'Giáo trình';
                const wantDays = Math.min(examPathWizDays, TEXTBOOK_LIMITS.maxDays);
                setExamPathTbProgress({ done: 0, total: wantDays });
                const tb = await generateTextbookPathWithAI({ text: examPathTbText, title, days: wantDays, difficultyId: examPathWizDifficulty, apiKey: anyGeminiKey, onProgress: (done, total) => setExamPathTbProgress({ done, total }), pageTexts: tbPagesRef.current && tbPagesRef.current.texts, pageToken: tbPagesRef.current && tbPagesRef.current.token });
                nodes = tb.nodes; tbMeta = tb;
                const used = JSON.stringify(user.examPathSaves || []).length + JSON.stringify(user.library || []).length + JSON.stringify(nodes).length;
                if (used > 900000) throw new Error('Dữ liệu hồ sơ gần đầy (giới hạn 1 MB). Hãy xoá bớt Đạo Lộ trong Kho hoặc Bí Tịch cũ rồi thử lại.');
            } else {
                nodes = await generateSubjectPathWithAI(examPathWizSubjects, examPathWizDays, examPathWizDifficulty, anyGeminiKey);
                title = examPathWizSubjects.join(' + ');
            }
            const examPath = { active: true, title, source: examPathWizMode, ...(tbMeta ? { lang: tbMeta.lang } : {}), days: tbMeta ? tbMeta.days : Number(examPathWizDays), difficulty: examPathWizDifficulty, createdAt: Date.now(), nodes };
            await safeUserUpdate(user.uid, { examPath });
            playSfx('SUCCESS');
            setExamPathTab('TREE');
            let extra = '';
            if (tbMeta) {
                if (examPathTbMakeDeck) extra += '\n' + saveVocabDeck(title, tbMeta.lang, tbMeta.deckItems);
                if (!anyGeminiKey) extra += '\n(Chưa có API Key nên giáo trình được chia ngày tại chỗ, ít câu hỏi hơn. Nhập Key ở mục Học Qua Video để AI soạn bài đầy đủ.)';
                else if (tbMeta.aiFailed) extra += '\n(AI lỗi ở ' + tbMeta.aiFailed + ' ngày nên các ngày đó dùng chế độ cơ bản.)';
                if (tbMeta.days < examPathWizDays) extra += '\n(Giáo trình chỉ đủ nội dung cho ' + tbMeta.days + ' ngày nên lộ trình được rút gọn.)';
                if (examPathTbAudio.length) { setExamPathTbReading('Đang gắn ' + examPathTbAudio.length + ' audio vào các ngày…'); extra += '\n🎧 ' + await attachAudioFiles(examPathTbAudio, null, examPath); setExamPathTbAudio([]); }
                setExamPathTbText(''); setExamPathTbFileName(''); tbPagesRef.current = null; setExamPathTbPageCount(0);   // ảnh trang giờ thuộc về Đạo Lộ (giữ lại)
            }
            alert(`Đã khai mở Đạo Lộ "${title}" - ${nodes.length} Ải chờ Ngài chinh phục!` + extra);
        } catch (e) {
            playSfx('FAIL');
            alert("Khai mở Đạo Lộ thất bại! Chi tiết: " + shortErr(e.message));
        } finally {
            setExamPathGenerating(false); setExamPathTbProgress(null); setExamPathTbReading('');
        }
    };
    const saveExamPathAction = async () => {
        if (!user.examPath?.active) return;
        const saves = user.examPathSaves || [];
        const entry = buildSaveEntry(user.examPath);
        if (!saves.some(s => s.id === entry.id) && saves.length >= EXAM_PATH_SAVE_MAX) { playSfx('FAIL'); return alert(`Kho Đạo Lộ đã đầy (${EXAM_PATH_SAVE_MAX}). Hãy xoá bớt 1 Đạo Lộ đã lưu.`); }
        try { await safeUserUpdate(user.uid, { examPathSaves: upsertSave(saves, entry) }); playSfx('SUCCESS'); alert(`Đã lưu Đạo Lộ "${entry.title}" vào Kho (${upsertSave(saves, entry).length}/${EXAM_PATH_SAVE_MAX}).`); }
        catch (e) { playSfx('FAIL'); alert('Lưu thất bại: ' + shortErr(e.message)); }
    };
    const newExamPathAction = async () => {
        const saves = user.examPathSaves || [];
        const entry = buildSaveEntry(user.examPath);
        if (!saves.some(s => s.id === entry.id) && saves.length >= EXAM_PATH_SAVE_MAX) { playSfx('FAIL'); return alert(`Kho Đạo Lộ đã đầy (${EXAM_PATH_SAVE_MAX}). Hãy xoá bớt 1 Đạo Lộ đã lưu trước.`); }
        if (!(await askConfirm("Cất Đạo Lộ hiện tại vào Kho (giữ nguyên tiến độ) để tạo Đạo Lộ MỚI?"))) return;
        try { await safeUserUpdate(user.uid, { examPathSaves: upsertSave(saves, entry), examPath: firebase.firestore.FieldValue.delete() }); playSfx('CLICK'); setExamPathTab('TREE'); }
        catch (e) { playSfx('FAIL'); alert('Thất bại: ' + shortErr(e.message)); }
    };
    const loadSavedExamPathAction = async (sv) => {
        const saves = user.examPathSaves || [];
        let next = saves.filter(s => s.id !== sv.id);
        if (user.examPath?.active) {
            const cur = buildSaveEntry(user.examPath);
            if (next.length >= EXAM_PATH_SAVE_MAX) { playSfx('FAIL'); return alert('Kho đã đầy, hãy xoá bớt 1 Đạo Lộ trước khi chuyển.'); }
            if (!(await askConfirm(`Chuyển sang "${sv.title}"? Đạo Lộ hiện tại "${cur.title}" sẽ được cất vào Kho với đầy đủ tiến độ.`))) return;
            next = upsertSave(next, cur);
        }
        try { await safeUserUpdate(user.uid, { examPath: sv.path, examPathSaves: next }); playSfx('SUCCESS'); setExamPathTab('TREE'); }
        catch (e) { playSfx('FAIL'); alert('Chuyển thất bại: ' + shortErr(e.message)); }
    };
    const deleteSavedExamPathAction = async (sv) => {
        if (!(await askConfirm(`Xoá hẳn Đạo Lộ đã lưu "${sv.title}"? Không thể khôi phục.`))) return;
        try { await safeUserUpdate(user.uid, { examPathSaves: (user.examPathSaves || []).filter(s => s.id !== sv.id) }); playSfx('FAIL'); }
        catch (e) { alert('Xoá thất bại: ' + shortErr(e.message)); }
    };
    const resetExamPathAction = async () => {
        if (!(await askConfirm("XOÁ HẲN Đạo Lộ hiện tại? Toàn bộ tiến độ sẽ mất (muốn giữ lại hãy bấm 'Lưu' hoặc '+ Mới')."))) return;
        playSfx('FAIL');
        try { [...new Set((user.examPath?.nodes || []).map(n => n.lesson && n.lesson.pageToken).filter(Boolean))].forEach(t => pagesDeleteToken(t).catch(() => {})); } catch (e) {}
        await safeUserUpdate(user.uid, { examPath: firebase.firestore.FieldValue.delete() });
        setExamPathTab('TREE');
    };
    // Bát Quái Đồ: xin AI viết 1 đoạn nhận xét ngắn dựa trên % thành thạo THUẦN CLIENT đã tính sẵn
    // (computeTopicMastery) - AI chỉ viết LỜI KHUYÊN, không tính lại điểm, nên luôn nhất quán.
    const getExamPathAiAdvice = async () => {
        if (!anyGeminiKey) { playSfx('FAIL'); return alert("Cần API Key (Gemini) để AI viết nhận xét! Vào mục HỌC QUA VIDEO TIÊN ÂM để nhập Key miễn phí."); }
        const mastery = computeTopicMastery(user.examPath);
        if (Object.keys(mastery).length === 0) { playSfx('FAIL'); return alert("Chưa có dữ liệu! Hãy hoàn thành ít nhất 1 Ải trước đã."); }
        playSfx('CLICK');
        setExamPathRadarLoading(true);
        try {
            const prompt = `Đây là % thành thạo của 1 học sinh theo từng chủ đề (0-100): ${JSON.stringify(mastery)}. Hãy viết 1 đoạn NHẬN XÉT NGẮN (khoảng 3-4 câu, tiếng Việt, giọng khích lệ như một vị Sư Phụ trong truyện tu tiên) chỉ ra chủ đề đang YẾU NHẤT cần ôn thêm và chủ đề đã VỮNG nhất, kèm 1 lời khuyên hành động cụ thể tiếp theo. KHÔNG dùng markdown, chỉ trả về đoạn văn thuần.`;
            const data = await geminiGenerateContent(anyGeminiKey, [{ text: prompt }]);
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
            setExamPathRadarAdvice(text.trim() || 'Chưa nhận được nhận xét, thử lại sau nhé.');
        } catch (e) {
            alert("Lỗi xin nhận xét AI: " + shortErr(e.message));
        } finally {
            setExamPathRadarLoading(false);
        }
    };
    // 🏅 Chọn/gỡ danh hiệu Phong Thái Đạo Hữu đã nhận được (giống hệt cơ chế Khung Tên ở SHOP)
    const setExamPathActiveTitle = (titleId) => { playSfx('CLICK'); syncUserData({ examPathActiveTitle: titleId }); };
    // 🗺️ Đạo Hữu Bảng (Tu Luyện Chi Lộ): xếp theo "thời gian luyện thi" tích luỹ hôm nay (phút),
    // chỉ tính người có điểm > 0 để bảng không rợp toàn số 0.
    const examPathBoardList = useMemo(() => [...allUsers].filter(u => (u.examPathDailyScore || 0) > 0).sort((a, b) => (b.examPathDailyScore || 0) - (a.examPathDailyScore || 0)), [allUsers]);
    const examPathTopicMastery = useMemo(() => computeTopicMastery(user?.examPath), [user?.examPath]);

    // chọn audio cùng lúc với giáo trình (chỉ nhận âm thanh, tối đa 60 tệp)
    const addTbAudio = (e) => { const fl = Array.from((e.target.files) || []); e.target.value = ''; if (!fl.length) return; const ok = fl.filter(f => isAudioFile(f) && f.size <= AUDIO_LIMITS.maxFileBytes); const bad = fl.length - ok.length; setExamPathTbAudio(cur => { const seen = new Set(cur.map(f => f.name + f.size)); return [...cur, ...ok.filter(f => !seen.has(f.name + f.size))].slice(0, 60); }); if (bad) alert(bad + ' tệp bị bỏ qua (không phải âm thanh hoặc quá lớn).'); playSfx(ok.length ? 'CLICK' : 'FAIL'); };
    const removeTbAudio = (i) => setExamPathTbAudio(cur => cur.filter((_, k) => k !== i));
    const examPathLang = user.examPath?.lang || '';
    return { examPathLang, examPathTbPageCount, cancelTbReading, loadPageUrl, examPathTbAudio, examPathTbReading, addTbAudio, removeTbAudio, examPathAudioMsg, setExamPathAudioMsg, attachAudioFiles, removeNodeAudio, loadAudioUrl, examPathTbText, examPathTbTitle, examPathTbFileName, examPathTbMakeDeck, examPathTbProgress, setExamPathTbText, setExamPathTbTitle, setExamPathTbMakeDeck, handleTextbookFile, saveNodeVocabDeck, deleteSavedExamPathAction, examPathActiveNodeId, examPathBoardList, examPathDailyMetaRef, examPathFinaleInfo, examPathGenerating, examPathLastRunCounted, examPathNodeStartRef, examPathRadarAdvice, examPathRadarLoading, examPathRewardModal, examPathTab, examPathTimeLeftStr, examPathTopicMastery, examPathViewNode, examPathWindowOpen, examPathWizDays, examPathWizDifficulty, examPathWizLibId, examPathWizMode, examPathWizSubjectInput, examPathWizSubjects, getExamPathAiAdvice, loadSavedExamPathAction, newExamPathAction, resetExamPathAction, saveExamPathAction, setExamPathActiveNodeId, setExamPathActiveTitle, setExamPathFinaleInfo, setExamPathLastRunCounted, setExamPathRewardModal, setExamPathTab, setExamPathTimeLeftStr, setExamPathViewNode, setExamPathWindowOpen, setExamPathWizDays, setExamPathWizDifficulty, setExamPathWizLibId, setExamPathWizMode, setExamPathWizSubjectInput, setExamPathWizSubjects, setShowVictoryFx, setX2BoostTimeLeftStr, showVictoryFx, startExamPathAction, x2BoostTimeLeftStr };
}
