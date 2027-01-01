import { computeTopicMastery } from '../../lib/progress.js';
import { geminiGenerateContent } from '../../lib/gemini.js';
import { safeUserUpdate } from '../../lib/userData.js';
import { shortErr } from '../../lib/format.js';
import { SRS } from '../../lib/srs.js';
import { readScannedBook, buildBookPath, SCAN_MAX_DAYS, SCAN_MIN_DAYS, SCAN_PART_LESSONS, planBookParts, partTitleOf } from './bookPath.js';
import { pageGet } from '../../lib/bookStore.js';
import { geminiUploadFile } from '../../lib/gemini.js';
import { extractPdfText, isLikelyScanned, PDF_LIMITS } from '../../lib/pdfText.js';
import { isZipFile, extractAudioFromZip } from '../../lib/scan/zipReader.js';
import { firestore } from '../../config/firebase.js';
import { splitHeavyLessons, fitNodesToBudget, docBudgetFor, bytesOf, newContentKey, savePathContent, deletePathContent, loadLessonFull, saveLessonVocab, saveLessonSentences } from '../../lib/scan/pathContent.js';
import { fixAudioType } from './studyAudio.js';
import { AUDIO_LIMITS, isAudioFile, matchByName, buildAudioMatchPrompt, parseAudioMatchJson, briefOf, audioKey, audioPut, audioGet, audioDelete, newAudioId, fileTrack, persistPlannedAudios } from '../../lib/textbookAudio.js';
import { TEXTBOOK_LIMITS, cleanText } from '../../lib/textbook.js';
import { baseTitle, courseIdOf, textCourseId, lessonDecksFromNodes } from '../../lib/lessonDecks.js';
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
    const [examPathTbBook, setExamPathTbBook] = useState(null); // PDF scan đã chọn (File) - sẽ chụp trang + AI đọc khi bấm Khai Mở
    const [examPathStudyNode, setExamPathStudyNode] = useState(null); // Ải đang mở trong Khung Tu Luyện (ảnh sách + từ vựng + audio)
    const bookCancelRef = useRef(false);
    const [examPathAudioMsg, setExamPathAudioMsg] = useState(''); // tiến độ/kết quả gắn audio
    const [examPathTbAudio, setExamPathTbAudio] = useState([]);   // audio chọn SẴN cùng lúc với giáo trình: tự gắn vào đúng ngày ngay khi tạo xong Đạo Lộ
    const [examPathTbReading, setExamPathTbReading] = useState(''); // tiến độ đọc PDF/OCR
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
        if (ext === 'pdf') {   // PDF có chữ: đọc chữ tại máy (pdf.js). PDF SCAN: chụp từng trang -> AI đọc từng cụm (không giới hạn dung lượng)
            (async () => {
                try {
                    setExamPathTbReading('Đang kiểm tra PDF…');
                    const probe = await extractPdfText(f, { maxChars: 20000, maxPages: 12 });
                    if (isLikelyScanned(probe.text)) {
                        if (!anyGeminiKey) throw new Error('PDF này là bản scan (ảnh, không có lớp chữ). Hãy nhập API Key Gemini (mục Học Qua Video) để AI đọc từng trang.');
                        setExamPathTbBook(f); setExamPathTbText(''); setExamPathTbFileName(f.name);
                        setExamPathTbTitle(t => t || f.name.replace(/\.[^.]+$/, '').slice(0, 60)); playSfx('SUCCESS');
                        return;
                    }
                    setExamPathTbBook(null);
                    const res = await extractPdfText(f, { maxChars: TEXTBOOK_LIMITS.maxChars, onProgress: (p, t) => setExamPathTbReading('Đang đọc PDF… trang ' + p + '/' + t) });
                    done(res.text);
                    if (res.truncated) alert('PDF dài nên chỉ đọc phần đầu (tối đa ' + PDF_LIMITS.maxPages + ' trang / ' + TEXTBOOK_LIMITS.maxChars.toLocaleString('vi-VN') + ' ký tự). Phần còn lại hãy tải thành Đạo Lộ riêng.');
                } catch (err) { playSfx('FAIL'); alert('Không đọc được PDF: ' + shortErr((err && err.message) || String(err))); }
                finally { setExamPathTbReading(''); }
            })();
        } else if (ext === 'docx') {
            if (typeof mammoth === 'undefined') return alert('Thư viện đọc Word chưa tải xong, thử lại sau ít giây.');
            r.onload = ev => mammoth.extractRawText({ arrayBuffer: ev.target.result }).then(res => done(res.value)).catch(() => { playSfx('FAIL'); alert('Không đọc được tệp Word này.'); });
            r.readAsArrayBuffer(f);
        } else if (['txt', 'md', 'csv', 'tsv', 'text', ''].includes(ext)) { r.onload = ev => done(String(ev.target.result || '')); r.readAsText(f, 'utf-8'); }
        else { playSfx('FAIL'); alert('Định dạng .' + ext + ' chưa hỗ trợ. Dùng .pdf, .txt, .md hoặc .docx.'); }
    };
    // Lưu từ vựng giáo trình vào AI Sư Phụ: MỖI BÀI một bộ thẻ, khoá courseId/lessonId. Trả chuỗi thông báo.
    const saveLessonDecks = (path, lang, nodes, only) => {
        try {
            const lessons = lessonDecksFromNodes(nodes, { only });
            if (!lessons.some(l => l.items.length)) return 'Giáo trình này chưa nhận diện được từ vựng nào nên không tạo bộ thẻ.';
            if (!SRS.ready()) return 'Kho thẻ chưa sẵn sàng, bạn có thể thêm bộ thẻ sau.';
            const title = baseTitle(path.title).slice(0, 50), r = SRS.syncLessonDecks({ id: courseIdOf(path), title }, lang, lessons);
            if (!r.lessons) return r.full ? 'Kho thẻ đã đầy (tối đa 4000 thẻ) nên chưa tạo được bộ thẻ.' : 'Chưa tạo bộ nào: các từ chưa có nghĩa.';
            return '📇 AI Sư Phụ → "' + title + '": ' + r.lessons + ' bài (' + r.added + ' thẻ mới, ' + r.moved + ' thẻ chuyển sang, giữ tiến độ ôn).'
                + (r.shared ? '\n(' + r.shared + ' từ xuất hiện ở nhiều bài/bộ: hiện đủ ở từng bài, tiến độ tính chung.)' : '')
                + (r.missing.length ? '\n⚠️ Chưa tạo được: ' + r.missing.join(', ') + ' (chưa có từ kèm nghĩa).' : '')
                + (r.noMeaning ? '\n(' + r.noMeaning + ' từ chưa có nghĩa nên chưa thành thẻ: dịch bổ sung trong Khung Tu Luyện rồi chia lại.)' : '')
                + (r.full ? '\n(Kho thẻ đầy 4000 thẻ, một phần chưa được thêm.)' : '');
        } catch (e) { return 'Chưa tạo được bộ thẻ: ' + shortErr(e.message); }
    };
    // Tải đủ nội dung các Ải của một Đạo Lộ. missing = số Ải không tải được (mạng lỗi).
    const fullNodesOf = async (path) => {
        let missing = 0;
        const nodes = await Promise.all((path.nodes || []).map(async n => {
            if (n.type !== 'lesson' || !n.lesson) return n;
            const lesson = await loadLessonFull(firestore, user.uid, path.contentKey, n); if (lesson.missing) missing++;
            return { ...n, lesson };
        }));
        return { nodes, missing };
    };
    // Nút "Chia từ vựng theo bài": cho Đạo Lộ đã tạo từ trước, gồm cả các phần cùng sách trong Kho.
    const syncPathDecks = async () => {
        const ep = user.examPath; if (!ep || ep.source !== 'textbook') return;
        playSfx('CLICK');
        try {
            const others = (user.examPathSaves || []).map(s => s.path).filter(p => p && p.source === 'textbook' && p.createdAt !== ep.createdAt && courseIdOf(p) === courseIdOf(ep));
            const loaded = await Promise.all([ep, ...others].map(fullNodesOf));
            const missing = loaded.reduce((a, x) => a + x.missing, 0);
            alert(saveLessonDecks(ep, ep.lang || '', loaded.flatMap(x => x.nodes)) + (missing ? '\n⚠️ ' + missing + ' Ải chưa tải được nội dung, bấm lại khi có mạng.' : ''));
        } catch (e) { alert('Chưa chia được từ vựng: ' + shortErr((e && e.message) || String(e))); }
    };
    // 🎧 GẮN AUDIO: chọn nhiều tệp -> khớp theo tên tệp (第3课 / Bài 3 / Day 3...) -> tệp chưa khớp thì nhờ AI NGHE rồi chọn ngày.
    // Tệp âm thanh lưu trên máy này (IndexedDB); hồ sơ chỉ giữ tên/dung lượng. forceNodeId: gắn thẳng vào 1 Ải (từ khung chi tiết Ải).
    const guessMime = (f) => f.type || ({ mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg' }[(f.name.split('.').pop() || '').toLowerCase()] || 'audio/mpeg');
    const fileToBase64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được tệp')); r.readAsDataURL(f); });
    const attachAudioFiles = async (fileList, forceNodeId, epOverride) => {
        const ep = epOverride || user.examPath; if (!ep || !ep.active) return '';
        let files = Array.from(fileList || []); if (!files.length) return '';
        if (files.some(isZipFile)) { // .ZIP -> giải nén tại máy thành các tệp audio (không giới hạn 60 tệp; tối đa 500/zip)
            const flat = [];
            for (const f of files) {
                if (!isZipFile(f)) { flat.push(f); continue; }
                try { setExamPathAudioMsg('Đang giải nén ' + f.name + '…'); flat.push(...await extractAudioFromZip(f, { onProgress: (d, t) => setExamPathAudioMsg('Giải nén ' + f.name + ': ' + d + '/' + t) })); }
                catch (err) { flat.push({ name: f.name, size: f.size, type: '', __zipErr: shortErr((err && err.message) || String(err)) }); }
            }
            files = flat;
        }
        const pathId = ep.createdAt, added = {}, report = { ok: [], ai: 0, skip: [] };
        const countOf = (id) => ((ep.nodes.find(n => n.id === id)?.audio || []).length) + (added[id] || []).length;
        for (let i = 0; i < files.length; i++) {
            const f = files[i]; setExamPathAudioMsg('Đang xử lý ' + (i + 1) + '/' + files.length + ': ' + f.name);
            if (f.__zipErr) { report.skip.push(f.name + ': ' + f.__zipErr); continue; }
            if (!isAudioFile(f)) { report.skip.push(f.name + ' (không phải âm thanh)'); continue; }
            if (f.size > AUDIO_LIMITS.maxFileBytes) { report.skip.push(f.name + ' (quá ' + Math.round(AUDIO_LIMITS.maxFileBytes / 1048576) + ' MB)'); continue; }
            const mt = forceNodeId ? {} : matchByName(f.name, ep.nodes); const track = mt.track || (fileTrack(f.name) || {}).track || '';
            let nodeId = forceNodeId || mt.nodeId, how = forceNodeId ? 'chọn tay' : (mt.how || 'tên tệp');
            if (!nodeId && anyGeminiKey) {
                try {
                    const data = await geminiGenerateContent(anyGeminiKey, [{ text: buildAudioMatchPrompt(briefOf(ep.nodes)) }, (f.size <= AUDIO_LIMITS.maxAiBytes ? { inline_data: { mime_type: guessMime(f), data: await fileToBase64(f) } } : await geminiUploadFile(anyGeminiKey, f, guessMime(f), f.name, (t) => setExamPathAudioMsg(f.name + ': ' + t)).then(u => ({ file_data: { mime_type: u.mime, file_uri: u.uri } })))]);
                    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
                    const m = parseAudioMatchJson(raw, ep.nodes.filter(n => n.type === 'lesson').map(n => n.day));
                    if (m.day) { nodeId = ep.nodes.find(n => n.type === 'lesson' && n.day === m.day)?.id; how = 'AI nghe'; report.ai++; }
                } catch (e) { /* AI lỗi -> để ở danh sách chưa gắn được */ }
            }
            if (!nodeId) { report.skip.push(f.name + (anyGeminiKey ? ' (không khớp tên và AI không xác định được ngày)' : ' (không khớp tên, chưa có API Key để AI nghe)')); continue; }
            if (countOf(nodeId) >= AUDIO_LIMITS.maxPerDay) { report.skip.push(f.name + ' (ngày này đã đủ ' + AUDIO_LIMITS.maxPerDay + ' audio)'); continue; }
            try { const id = newAudioId(); await audioPut(audioKey(pathId, id), f); (added[nodeId] = added[nodeId] || []).push({ id, name: f.name.slice(0, 80), size: f.size, how, ...(track ? { track } : {}) }); report.ok.push(f.name + ' → Ngày ' + ep.nodes.find(n => n.id === nodeId).day + ' (' + how + ')'); }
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
    const loadPageUrl = async (n) => { const ep = user.examPath; const blob = ep && ep.bookId && await pageGet(ep.bookId, n); return blob ? URL.createObjectURL(blob) : null; };
    const stopBookRead = () => { bookCancelRef.current = true; };
    const loadAudioUrl = async (audioId, name) => { const ep = user.examPath; let blob = ep && await audioGet(audioKey(ep.createdAt, audioId)); if (blob) blob = await fixAudioType(blob, name); return blob ? URL.createObjectURL(blob) : null; };   // iOS làm mất type của Blob lấy từ IndexedDB -> khôi phục để Safari chịu phát
    const hydrateLesson = (node) => loadLessonFull(firestore, user.uid, user.examPath && user.examPath.contentKey, node);
    // ✏️ Lưu từ vựng đã sửa/thêm/xoá của 1 Ải (Khung Tu Luyện). Sách scan/giáo trình đã tách nặng -> ghi đúng mảnh nội dung; Ải cũ (vocab nằm trong hồ sơ) -> ghi vào hồ sơ.
    const cleanVocab = (list) => (list || []).map(v => { const t = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n); return { ...v, original: t(v.original, 80), pinyin: t(v.pinyin, 80), translated: t(v.translated, 200), ...(v.pos ? { pos: t(v.pos, 40) } : {}), ...(v.example ? { example: t(v.example, 240) } : {}), ...(v.exampleTranslated ? { exampleTranslated: t(v.exampleTranslated, 240) } : {}) }; }).filter(v => v.original);   // giữ cả từ chưa có nghĩa (chờ AI dịch bổ sung) thay vì lặng lẽ xoá mất
    const saveLessonVocabAction = async (nodeId, vocab) => {
        const ep = user.examPath; const node = ep && (ep.nodes || []).find(n => n.id === nodeId); if (!node) throw new Error('Không tìm thấy Ải này trong Đạo Lộ hiện tại.');
        const clean = cleanVocab(vocab);
        if (node.lesson && node.lesson.ref !== undefined && ep.contentKey) await saveLessonVocab(firestore, user.uid, ep.contentKey, node, clean);
        else await safeUserUpdate(user.uid, { examPath: { ...ep, nodes: ep.nodes.map(n => n.id === nodeId ? { ...n, lesson: { ...(n.lesson || {}), vocab: clean } } : n) } });
        return clean;
    };
    // 🌐 Lưu câu bài khoá sau khi dịch bổ sung (chỉ đổi đúng trường sentences của đúng Ải).
    const saveLessonSentencesAction = async (nodeId, sentences) => {
        const ep = user.examPath; const node = ep && (ep.nodes || []).find(n => n.id === nodeId); if (!node) throw new Error('Không tìm thấy Ải này trong Đạo Lộ hiện tại.');
        const t = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n), clean = (sentences || []).map(s => ({ ...s, zh: t(s.zh, 200), pinyin: t(s.pinyin, 260), vi: t(s.vi, 300) })).filter(s => s.zh);
        if (node.lesson && node.lesson.ref !== undefined && ep.contentKey) await saveLessonSentences(firestore, user.uid, ep.contentKey, node, clean);
        else await safeUserUpdate(user.uid, { examPath: { ...ep, nodes: ep.nodes.map(n => n.id === nodeId ? { ...n, lesson: { ...(n.lesson || {}), sentences: clean } } : n) } });
        return clean;
    };
    const keyInUse = (key, saves, cur) => !!key && ((cur && cur.contentKey === key) || (saves || []).some(sv => sv.path && sv.path.contentKey === key));
    const saveNodeVocabDeck = async (node) => {
        const full = await hydrateLesson(node);
        const ep = user.examPath || {};
        playSfx('CLICK'); alert(saveLessonDecks(ep, ep.lang || '', (ep.nodes || []).map(n => n.id === node.id ? { ...node, lesson: full } : n), node.id));
    };
    // 📚✂️ Sách scan DÀI -> nhiều lộ trình (mỗi cái <= SCAN_PART_LESSONS bài). Phần 1 học ngay, các phần sau cất vào Kho Đạo Lộ (giữ nguyên tiến độ từng phần).
    // Nội dung nặng của MỖI phần nằm ở tài liệu riêng (contentKey riêng) nên không phần nào làm hồ sơ vượt 1 MB; phần "nhẹ" chia đều ngân sách hồ sơ.
    const createBookPartPaths = async ({ rb, groups, title, wantDays }) => {
        const saves = user.examPathSaves || [], free = EXAM_PATH_SAVE_MAX - saves.length;
        if (groups.length - 1 > free) throw new Error('Sách cần ' + groups.length + ' lộ trình nhưng Kho Đạo Lộ chỉ còn ' + Math.max(0, free) + ' chỗ trống (tối đa ' + EXAM_PATH_SAVE_MAX + '). Hãy xoá bớt Đạo Lộ trong Kho rồi bấm Khai Mở lại - tiến độ đọc sách đã lưu trên máy nên không phải đọc lại.');
        const total = rb.lessons.length, base = Date.now();
        const built = groups.map((g, i) => ({
            g, title: partTitleOf(title, i, groups.length, g), createdAt: base + i,
            tb: buildBookPath({ lessons: g, days: Math.max(SCAN_MIN_DAYS, Math.round(wantDays * g.length / total)), difficultyId: examPathWizDifficulty, bookId: rb.bookId, numPages: rb.numPages, failedPages: i === 0 ? rb.failedPages : [], audioFiles: examPathTbAudio, autoFlashcard: examPathTbMakeDeck })
        }));
        const bd = docBudgetFor(user), per = Math.floor((bd.budget - 6000) / built.length);
        let storedAudio = 0; const audioFailed = [], paths = [];
        for (let i = 0; i < built.length; i++) {
            const b = built[i]; let nodes = b.tb.nodes;
            setExamPathTbReading('Đang lưu phần ' + (i + 1) + '/' + built.length + '…');
            if (b.tb.audioPlanned) { const pr = await persistPlannedAudios(nodes, examPathTbAudio, b.createdAt); nodes = pr.nodes; storedAudio += pr.stored; audioFailed.push(...pr.failed); }
            const split = splitHeavyLessons(nodes);
            try { nodes = fitNodesToBudget(split.nodes, per); }
            catch (e) { throw new Error('Phần ' + (i + 1) + '/' + built.length + ': ' + e.message + (bd.top.length ? ' (Hồ sơ đang bị chiếm nhiều nhất bởi: ' + bd.top.map(([k, kb]) => k + ' ' + kb + ' KB').join(', ') + '.)' : '')); }
            let contentKey = '';
            if (split.chunks.length) { contentKey = newContentKey(); await savePathContent(firestore, user.uid, contentKey, split.chunks); }
            paths.push({ active: true, title: b.title, source: 'textbook', ...(contentKey ? { contentKey } : {}), lang: b.tb.lang, bookId: b.tb.bookId, pageCount: b.tb.pageCount, days: b.tb.days, difficulty: examPathWizDifficulty, createdAt: b.createdAt, nodes });
        }
        let newSaves = saves;   // Phần 2 nằm trên cùng trong Kho, rồi tới Phần 3...
        for (let i = paths.length - 1; i >= 1; i--) newSaves = upsertSave(newSaves, buildSaveEntry(paths[i]));
        await safeUserUpdate(user.uid, { examPath: paths[0], examPathSaves: newSaves });
        playSfx('SUCCESS'); setExamPathTab('TREE');
        let extra = '';
        if (examPathTbMakeDeck) extra += '\n' + saveLessonDecks({ ...paths[0], title }, built[0].tb.lang, built.flatMap(b => b.tb.nodes));
        const failedPages = rb.failedPages || [];
        if (failedPages.length) extra += '\n(' + failedPages.length + ' trang chưa đọc được: trang ' + failedPages.slice(0, 12).join(', ') + (failedPages.length > 12 ? '…' : '') + '. Các trang này vẫn xem được ảnh trong Khung Tu Luyện.)';
        const warns = [...new Set(built.flatMap(b => b.tb.warnings || []))]; if (warns.length) extra += '\n(' + warns.join(' ') + ')';
        if (storedAudio) extra += '\n🎧 Đã gắn ' + storedAudio + ' audio theo bài/track' + (audioFailed.length ? ' (không lưu được: ' + audioFailed.slice(0, 5).join(', ') + ')' : '') + '.';
        const unmatchedAll = examPathTbAudio.map((_, i) => i).filter(i => built.every(b => !b.tb.audioPlanned || b.tb.audioReport.unmatchedIndexes.includes(i)));   // tệp không khớp phần nào -> nhờ AI nghe (gắn vào phần đang học)
        const rest = built.some(b => b.tb.audioPlanned) ? examPathTbAudio.filter((_, i) => unmatchedAll.includes(i) && isAudioFile(examPathTbAudio[i])) : examPathTbAudio;
        if (rest.length) { setExamPathTbReading('Đang gắn ' + rest.length + ' audio còn lại (AI nghe)…'); extra += '\n🎧 ' + await attachAudioFiles(rest, null, paths[0]); }
        setExamPathTbAudio([]); setExamPathTbText(''); setExamPathTbFileName(''); setExamPathTbBook(null);
        alert('Sách ' + total + ' bài được chia thành ' + paths.length + ' lộ trình:\n' + paths.map((p, i) => (i === 0 ? '▶ ' : '📦 ') + p.title + ' - ' + p.nodes.length + ' Ải' + (i === 0 ? ' (đang học)' : ' (trong Kho Đạo Lộ)')).join('\n') + extra);
    };
    const startExamPathAction = async () => {
        if (examPathWizMode === 'library' && !examPathWizLibId) { playSfx('FAIL'); return alert("Xin chọn 1 Bí Tịch đã có trong Tàng Kinh Các làm nguồn đề!"); }
        if (examPathWizMode === 'textbook' && !examPathTbBook && examPathTbText.trim().length < 200) { playSfx('FAIL'); return alert('Hãy tải tệp giáo trình (.pdf/.txt/.docx) hoặc dán nội dung giáo trình vào trước!'); }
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
                const wantDays = Math.min(examPathWizDays, examPathTbBook ? SCAN_MAX_DAYS : TEXTBOOK_LIMITS.maxDays);   // PDF scan: không tốn AI theo ngày nên cho tới 180 ngày
                setExamPathTbProgress({ done: 0, total: wantDays });
                let tb;
                if (examPathTbBook) { // 📚 PDF scan: chụp trang -> AI đọc -> gom bài (tiến độ lưu trên máy, bấm lại là tiếp tục)
                    bookCancelRef.current = false;
                    const rb = await readScannedBook({ file: examPathTbBook, title, apiKey: anyGeminiKey, onStatus: setExamPathTbReading, isCancelled: () => bookCancelRef.current });
                    const groups = planBookParts(rb.lessons, SCAN_PART_LESSONS);   // sách > 10 bài -> đề nghị chia nhiều lộ trình
                    if (groups.length > 1 && await askConfirm('Sách có ' + rb.lessons.length + ' bài - hơi dài cho 1 lộ trình.\n\nChia thành ' + groups.length + ' lộ trình (mỗi lộ trình ' + groups.map(g => g.length).join(' + ') + ' bài)? Phần 1 học ngay, các phần sau cất vào Kho Đạo Lộ.\n\n(Chọn Hủy = giữ 1 lộ trình duy nhất, có thể vượt giới hạn dữ liệu hồ sơ.)')) {
                        await createBookPartPaths({ rb, groups, title, wantDays });
                        return;
                    }
                    tb = buildBookPath({ lessons: rb.lessons, days: wantDays, difficultyId: examPathWizDifficulty, bookId: rb.bookId, numPages: rb.numPages, failedPages: rb.failedPages, audioFiles: examPathTbAudio, autoFlashcard: examPathTbMakeDeck });
                } else tb = await generateTextbookPathWithAI({ text: examPathTbText, title, days: wantDays, difficultyId: examPathWizDifficulty, apiKey: anyGeminiKey, onProgress: (done, total) => setExamPathTbProgress({ done, total }) });
                nodes = tb.nodes; tbMeta = tb;
                const used = tb.bookId ? 0 : bytesOf(user.examPathSaves || []) + bytesOf(user.library || []) + bytesOf(nodes);   // PDF scan: tách nội dung nặng ở bước lưu bên dưới
                if (used > 900000) throw new Error('Dữ liệu hồ sơ gần đầy (giới hạn 1 MB). Hãy xoá bớt Đạo Lộ trong Kho hoặc Bí Tịch cũ rồi thử lại.');
            } else {
                nodes = await generateSubjectPathWithAI(examPathWizSubjects, examPathWizDays, examPathWizDifficulty, anyGeminiKey);
                title = examPathWizSubjects.join(' + ');
            }
            const createdAt = Date.now(); let audioNote = '';
            if (tbMeta && tbMeta.audioPlanned) { // audio đã được xếp theo bài/track: lưu tệp vào IndexedDB rồi mới ghi hồ sơ (không để lại liên kết audio mồ côi)
                setExamPathTbReading('Đang lưu ' + tbMeta.audioReport.matched + ' audio vào máy…');
                const pr = await persistPlannedAudios(nodes, examPathTbAudio, createdAt); nodes = pr.nodes;
                audioNote = '\n🎧 Đã gắn ' + pr.stored + ' audio theo bài/track' + (pr.failed.length ? ' (không lưu được: ' + pr.failed.slice(0, 5).join(', ') + ')' : '') + '.';
            }
            let contentKey = '';
            if (tbMeta && tbMeta.bookId) { // PDF scan: từ vựng/câu/ngữ pháp sang tài liệu riêng -> hồ sơ chỉ giữ phần nhẹ, không vượt 1 MB
                setExamPathTbReading('Đang lưu nội dung bài học…');
                const split = splitHeavyLessons(nodes), bd = docBudgetFor(user);
                try { nodes = fitNodesToBudget(split.nodes, bd.budget - 6000); }
                catch (e) { throw new Error(e.message + (bd.top.length ? ' (Hồ sơ đang bị chiếm nhiều nhất bởi: ' + bd.top.map(([k, kb]) => k + ' ' + kb + ' KB').join(', ') + '.)' : '')); }
                if (split.chunks.length) { contentKey = newContentKey(); await savePathContent(firestore, user.uid, contentKey, split.chunks); }
            }
            const examPath = { active: true, title, source: examPathWizMode, ...(contentKey ? { contentKey } : {}), ...(tbMeta ? { lang: tbMeta.lang } : {}), ...(tbMeta && !tbMeta.bookId ? { courseId: textCourseId(examPathTbText, tbMeta.days) } : {}), ...(tbMeta && tbMeta.bookId ? { bookId: tbMeta.bookId, pageCount: tbMeta.pageCount } : {}), days: tbMeta ? tbMeta.days : Number(examPathWizDays), difficulty: examPathWizDifficulty, createdAt, nodes };
            await safeUserUpdate(user.uid, { examPath });
            playSfx('SUCCESS');
            setExamPathTab('TREE');
            let extra = '';
            if (tbMeta) {
                if (examPathTbMakeDeck) extra += '\n' + saveLessonDecks(examPath, tbMeta.lang, tbMeta.deckNodes || tbMeta.nodes);
                if (tbMeta.bookId && tbMeta.failedPages && tbMeta.failedPages.length) extra += '\n(' + tbMeta.failedPages.length + ' trang chưa đọc được: trang ' + tbMeta.failedPages.slice(0, 12).join(', ') + (tbMeta.failedPages.length > 12 ? '…' : '') + '. Các trang này vẫn xem được ảnh trong Khung Tu Luyện.)';
                if (!tbMeta.bookId && !anyGeminiKey) extra += '\n(Chưa có API Key nên giáo trình được chia ngày tại chỗ, ít câu hỏi hơn. Nhập Key ở mục Học Qua Video để AI soạn bài đầy đủ.)';
                else if (!tbMeta.bookId && tbMeta.aiFailed) extra += '\n(AI lỗi ở ' + tbMeta.aiFailed + ' ngày nên các ngày đó dùng chế độ cơ bản.)';
                if (tbMeta.warnings && tbMeta.warnings.length) extra += '\n(' + tbMeta.warnings.join(' ') + ')';
                if (!tbMeta.bookId && tbMeta.days < examPathWizDays) extra += '\n(Giáo trình chỉ đủ nội dung cho ' + tbMeta.days + ' ngày nên lộ trình được rút gọn.)';
                extra += audioNote;
                if (tbMeta.audioReport && tbMeta.audioReport.skipped && tbMeta.audioReport.skipped.length) extra += '\n(Bỏ qua ' + tbMeta.audioReport.skipped.length + ' tệp không phải âm thanh.)';
                const rest = tbMeta.audioPlanned ? examPathTbAudio.filter((_, i) => tbMeta.audioReport.unmatchedIndexes.includes(i)) : examPathTbAudio;   // tệp tên không nhận ra -> nhờ AI nghe như cũ
                if (rest.length) { setExamPathTbReading('Đang gắn ' + rest.length + ' audio còn lại (AI nghe)…'); extra += '\n🎧 ' + await attachAudioFiles(rest, null, examPath); }
                setExamPathTbAudio([]);
                setExamPathTbText(''); setExamPathTbFileName(''); setExamPathTbBook(null);
            }
            alert(`Đã khai mở Đạo Lộ "${title}" - ${nodes.length} Ải chờ Ngài chinh phục!` + extra);
        } catch (e) {
            playSfx('FAIL');
            alert("Khai mở Đạo Lộ thất bại! Chi tiết: " + shortErr(e.message));
        } finally {
            setExamPathGenerating(false); setExamPathTbProgress(null); setExamPathTbReading(''); setExamPathTbReading('');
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
        try { const rest = (user.examPathSaves || []).filter(s => s.id !== sv.id); await safeUserUpdate(user.uid, { examPathSaves: rest }); playSfx('FAIL');
            const k = sv.path && sv.path.contentKey; if (k && !keyInUse(k, rest, user.examPath)) deletePathContent(firestore, user.uid, k); }
        catch (e) { alert('Xoá thất bại: ' + shortErr(e.message)); }
    };
    const resetExamPathAction = async () => {
        if (!(await askConfirm("XOÁ HẲN Đạo Lộ hiện tại? Toàn bộ tiến độ sẽ mất (muốn giữ lại hãy bấm 'Lưu' hoặc '+ Mới')."))) return;
        playSfx('FAIL');
        const k = user.examPath && user.examPath.contentKey;
        await safeUserUpdate(user.uid, { examPath: firebase.firestore.FieldValue.delete() });
        if (k && !keyInUse(k, user.examPathSaves, null)) deletePathContent(firestore, user.uid, k);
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

    // chọn audio cùng lúc với giáo trình (chỉ nhận âm thanh, không giới hạn 60 tệp, nhận cả .ZIP)
    // Chọn audio SẴN cùng giáo trình: nhận tệp lẻ và/hoặc .ZIP (tự giải nén tại máy, giữ tên thư mục "Bài 3/…" để nhận diện bài).
    const addTbAudio = async (e) => {
        const picked = Array.from((e.target.files) || []); e.target.value = ''; if (!picked.length) return;
        let files = [], bad = 0; const notes = [];
        for (const f of picked) {
            if (isZipFile(f)) {
                try { setExamPathTbReading('Đang giải nén ' + f.name + '…'); const rep = {}; const got = await extractAudioFromZip(f, { report: rep, onProgress: (d, t) => setExamPathTbReading('Giải nén ' + f.name + ': ' + d + '/' + t) });
                    files.push(...got); notes.push(f.name + ': ' + got.length + ' audio' + (rep.errors && rep.errors.length ? ', lỗi ' + rep.errors.length + ' tệp' : '') + (rep.truncated ? ', bỏ ' + rep.truncated + ' tệp vượt giới hạn 500' : '')); }
                catch (err) { bad++; notes.push(f.name + ': ' + shortErr((err && err.message) || String(err))); }
            } else if (isAudioFile(f) && f.size <= AUDIO_LIMITS.maxFileBytes) files.push(f); else bad++;
        }
        setExamPathTbReading('');
        setExamPathTbAudio(cur => { const key = (f) => (f.zipPath || f.name) + '|' + f.size, seen = new Set(cur.map(key)); return [...cur, ...files.filter(f => !seen.has(key(f)) && seen.add(key(f)))].slice(0, 500); });
        if (bad || notes.length) alert((notes.length ? 'Kết quả giải nén:\n' + notes.join('\n') : '') + (bad && !notes.length ? bad + ' tệp bị bỏ qua (không phải âm thanh hoặc quá lớn).' : ''));
        playSfx(files.length ? 'CLICK' : 'FAIL');
    };
    const removeTbAudio = (i) => setExamPathTbAudio(cur => cur.filter((_, k) => k !== i));
    return { hydrateLesson, saveLessonVocab: saveLessonVocabAction, saveLessonSentences: saveLessonSentencesAction, examPathTbBook, examPathStudyNode, setExamPathStudyNode, loadPageUrl, stopBookRead, examPathTbAudio, examPathTbReading, addTbAudio, removeTbAudio, examPathAudioMsg, setExamPathAudioMsg, attachAudioFiles, removeNodeAudio, loadAudioUrl, examPathTbText, examPathTbTitle, examPathTbFileName, examPathTbMakeDeck, examPathTbProgress, setExamPathTbText, setExamPathTbTitle, setExamPathTbMakeDeck, handleTextbookFile, saveNodeVocabDeck, syncPathDecks, deleteSavedExamPathAction, examPathActiveNodeId, examPathBoardList, examPathDailyMetaRef, examPathFinaleInfo, examPathGenerating, examPathLastRunCounted, examPathNodeStartRef, examPathRadarAdvice, examPathRadarLoading, examPathRewardModal, examPathTab, examPathTimeLeftStr, examPathTopicMastery, examPathViewNode, examPathWindowOpen, examPathWizDays, examPathWizDifficulty, examPathWizLibId, examPathWizMode, examPathWizSubjectInput, examPathWizSubjects, getExamPathAiAdvice, loadSavedExamPathAction, newExamPathAction, resetExamPathAction, saveExamPathAction, setExamPathActiveNodeId, setExamPathActiveTitle, setExamPathFinaleInfo, setExamPathLastRunCounted, setExamPathRewardModal, setExamPathTab, setExamPathTimeLeftStr, setExamPathViewNode, setExamPathWindowOpen, setExamPathWizDays, setExamPathWizDifficulty, setExamPathWizLibId, setExamPathWizMode, setExamPathWizSubjectInput, setExamPathWizSubjects, setShowVictoryFx, setX2BoostTimeLeftStr, showVictoryFx, startExamPathAction, x2BoostTimeLeftStr };
}
