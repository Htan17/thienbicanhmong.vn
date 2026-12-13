// Dữ liệu GIẢ LẬP đúng cấu trúc giáo trình "HSK3 (3.0)": 212 trang, 8 bài, 60 audio 01-1.mp3 … 08-4.mp3.
// Dùng cho test và tools/scan-demo.mjs. Mô phỏng các tình huống thật của AI: batch vắt qua 2 bài, trang tiếp nối không in số bài,
// mục thiếu lessonNumber, từ lặp ở biên batch (pinyin viết cách khác), bìa/mục lục/phụ lục (từ tổng hợp cuối sách).
const RAW = `行李|xíngli|hành lý|dt.;机场|jīchǎng|sân bay|dt.;护照|hùzhào|hộ chiếu|dt.;医院|yīyuàn|bệnh viện|dt.;银行|yínháng|ngân hàng|dt.;超市|chāoshì|siêu thị|dt.;天气|tiānqì|thời tiết|dt.;书店|shūdiàn|hiệu sách|dt.;照片|zhàopiàn|bức ảnh|dt.;手机|shǒujī|điện thoại di động|dt.;电脑|diànnǎo|máy tính|dt.;房间|fángjiān|căn phòng|dt.;朋友|péngyou|bạn bè|dt.;老师|lǎoshī|giáo viên|dt.;学生|xuésheng|học sinh|dt.;邻居|línjū|hàng xóm|dt.;城市|chéngshì|thành phố|dt.;公园|gōngyuán|công viên|dt.;地铁|dìtiě|tàu điện ngầm|dt.;火车|huǒchē|tàu hỏa|dt.;饭馆|fànguǎn|quán ăn|dt.;水果|shuǐguǒ|hoa quả|dt.;牛奶|niúnǎi|sữa bò|dt.;面条|miàntiáo|mì sợi|dt.;礼物|lǐwù|quà tặng|dt.;假期|jiàqī|kỳ nghỉ|dt.;爱好|àihào|sở thích|dt.;问题|wèntí|vấn đề, câu hỏi|dt.;办法|bànfǎ|cách, biện pháp|dt.;经验|jīngyàn|kinh nghiệm|dt.;会议|huìyì|cuộc họp|dt.;公司|gōngsī|công ty|dt.`;
const VERBS = `接|jiē|đón;打扫|dǎsǎo|dọn dẹp;准备|zhǔnbèi|chuẩn bị;参加|cānjiā|tham gia;介绍|jièshào|giới thiệu;希望|xīwàng|hy vọng;同意|tóngyì|đồng ý;决定|juédìng|quyết định;担心|dānxīn|lo lắng;注意|zhùyì|chú ý;检查|jiǎnchá|kiểm tra;迟到|chídào|đến muộn;结束|jiéshù|kết thúc;开始|kāishǐ|bắt đầu;练习|liànxí|luyện tập;复习|fùxí|ôn tập;解决|jiějué|giải quyết;需要|xūyào|cần;遇到|yùdào|gặp phải;发现|fāxiàn|phát hiện;通知|tōngzhī|thông báo;邀请|yāoqǐng|mời;带|dài|mang theo;选择|xuǎnzé|lựa chọn;比较|bǐjiào|so sánh;放心|fàngxīn|yên tâm;努力|nǔlì|nỗ lực;关心|guānxīn|quan tâm;帮助|bāngzhù|giúp đỡ;打算|dǎsuàn|dự định;习惯|xíguàn|quen với;锻炼|duànliàn|rèn luyện;旅游|lǚyóu|du lịch;搬|bān|chuyển (nhà);租|zū|thuê;修|xiū|sửa chữa;改变|gǎibiàn|thay đổi;讨论|tǎolùn|thảo luận;参观|cānguān|tham quan;提醒|tíxǐng|nhắc nhở`;
const ADJS = `方便|fāngbiàn|tiện lợi;干净|gānjìng|sạch sẽ;安静|ānjìng|yên tĩnh;热闹|rènao|náo nhiệt;容易|róngyì|dễ;困难|kùnnan|khó khăn;重要|zhòngyào|quan trọng;认真|rènzhēn|nghiêm túc, chăm chỉ;健康|jiànkāng|khỏe mạnh;新鲜|xīnxiān|tươi;便宜|piányi|rẻ;聪明|cōngmíng|thông minh;年轻|niánqīng|trẻ;高兴|gāoxìng|vui;着急|zháojí|sốt ruột;满意|mǎnyì|hài lòng;特别|tèbié|đặc biệt;清楚|qīngchu|rõ ràng;舒服|shūfu|dễ chịu;有名|yǒumíng|nổi tiếng;熟悉|shúxī|quen thuộc;危险|wēixiǎn|nguy hiểm;轻松|qīngsōng|nhẹ nhõm;饿|è|đói`;
const parse = (str, pos) => str.split(';').map(x => { const [hanzi, pinyin, meaningVi, p] = x.split('|'); return { hanzi, pinyin, meaningVi, partOfSpeech: p || pos }; });
const NOUNS = parse(RAW, 'dt.'), V = parse(VERBS, 'đgt.'), A = parse(ADJS, 'tt.');

export const LESSON_COUNT = 8, TOTAL_PAGES = 212;
export const TITLES = ['我们去机场接你们', '这里的东西真方便', '周末你有什么打算', '她总是笑着跟我们打招呼', '你看过这部电影吗', '我们都习惯了', '你的汉语进步很快', '这件事怎么解决'];
const TEMPLATE = {
    'dt.': (w) => ({ hanzi: '这是' + w.hanzi + '。', pinyin: 'Zhè shì ' + w.pinyin + '.', meaningVi: 'Đây là ' + w.meaningVi + '.' }),
    'đgt.': (w) => ({ hanzi: '我们要' + w.hanzi + '。', pinyin: 'Wǒmen yào ' + w.pinyin + '.', meaningVi: 'Chúng ta cần ' + w.meaningVi + '.' }),
    'tt.': (w) => ({ hanzi: '这里很' + w.hanzi + '。', pinyin: 'Zhèlǐ hěn ' + w.pinyin + '.', meaningVi: 'Ở đây rất ' + w.meaningVi + '.' })
};

// 12 từ/bài: 4 danh từ + 5 động từ + 3 tính từ (đủ 96 từ cho 8 bài)
export const lessonWords = (L) => [...NOUNS.slice((L - 1) * 4, L * 4), ...V.slice((L - 1) * 5, L * 5), ...A.slice((L - 1) * 3, L * 3)];
const lessonSentences = (L) => lessonWords(L).map((w, i) => ({ ...TEMPLATE[w.partOfSpeech](w), speaker: i % 2 ? '小红' : '小明', track: L + '-' + (1 + Math.floor(i / 4)) }));
const lessonGrammar = (L) => [{ title: '语法 ' + L + '.1：“把”字句', explanationVi: 'Câu chữ 把 đặt tân ngữ trước động từ để nhấn mạnh kết quả xử lý.', examples: ['我把行李放在这儿。', '请把门关上。'] },
    { title: '语法 ' + L + '.2：“了”表示完成', explanationVi: 'Trợ từ 了 đặt sau động từ để biểu thị hành động đã hoàn thành.', examples: ['他买了一本书。'] }];

// Nội dung từng trang của bài L tại vị trí o (0..24) - mô phỏng bố cục sách thật
const pageItems = (L, o) => {
    const w = lessonWords(L), s = lessonSentences(L), g = lessonGrammar(L), it = { vocabulary: [], keySentences: [], grammarPoints: [], tracks: [] };
    if (o === 1 || o === 2) { it.vocabulary = w.slice((o - 1) * 6, o * 6).map(x => ({ ...x, track: L + '-4' })); it.tracks = [L + '-4']; }
    if (o >= 3 && o <= 6) { it.keySentences = s.slice((o - 3) * 3, (o - 2) * 3); it.tracks = [L + '-' + (o - 2 > 3 ? 3 : o - 2)]; }
    if (o === 7 || o === 8) it.grammarPoints = [g[o - 7]];
    return it;
};

/** Tạo mảng batchResults (JSON theo RESPONSE_SCHEMA, như AI trả về), mỗi batch 5 trang. */
export function makeHsk3Batches({ pagesPerBatch = 5 } = {}) {
    const lessonOfPage = (p) => (p >= 6 && p <= 205) ? { L: Math.floor((p - 6) / 25) + 1, o: (p - 6) % 25 } : null;
    const out = [], doms = [];
    for (let a = 1; a <= TOTAL_PAGES; a += pagesPerBatch) {
        const pages = Array.from({ length: Math.min(pagesPerBatch, TOTAL_PAGES - a + 1) }, (_, i) => a + i), infos = pages.map(lessonOfPage);
        const count = {}; infos.forEach(x => { if (x) count[x.L] = (count[x.L] || 0) + 1; });
        const dom = Object.keys(count).sort((x, y) => count[y] - count[x])[0], D = dom ? +dom : 0;
        const hasTitle = infos.some(x => x && x.L === D && x.o === 0);
        const b = { pageRange: a + (pages.length > 1 ? '–' + pages[pages.length - 1] : ''), lessonHint: { lessonNumber: D && hasTitle ? D : 0, title: D && hasTitle ? TITLES[D - 1] : '', isContinuation: !!D && !hasTitle }, pageLessons: [], vocabulary: [], grammarPoints: [], keySentences: [] };
        let n = 0;
        pages.forEach((p, i) => {
            const x = infos[i];
            if (!x) { b.pageLessons.push({ page: p, lessonNumber: 0, tracks: [] }); return; }
            const it = pageItems(x.L, x.o), inherit = x.L === D && !hasTitle;   // trang tiếp nối: AI không thấy số bài -> 0
            b.pageLessons.push({ page: p, lessonNumber: inherit ? 0 : x.L, tracks: it.tracks });
            const ln = () => (x.L === D && ++n % 3 === 0) || inherit ? 0 : x.L;   // 1/3 mục không ghi số bài
            it.vocabulary.forEach(v => b.vocabulary.push({ lessonNumber: ln(), ...v }));
            it.keySentences.forEach(v => b.keySentences.push({ lessonNumber: ln(), ...v }));
            it.grammarPoints.forEach(v => b.grammarPoints.push({ lessonNumber: ln(), ...v }));
        });
        doms.push(D);
        if (a >= 206) NOUNS.slice(0, 6).forEach(v => b.vocabulary.push({ lessonNumber: 0, ...v, track: '' }));   // phụ lục: bảng từ tổng hợp -> phải bị loại
        out.push(b);
    }
    // từ lặp ở biên batch (AI liệt kê lại từ cuối bảng), pinyin viết cách khác
    for (let i = 0; i + 1 < out.length; i++) { const last = out[i].vocabulary[out[i].vocabulary.length - 1], nx = out[i + 1]; if (last && last.pinyin.length > 4 && nx.lessonHint.isContinuation && doms[i] === doms[i + 1]) nx.vocabulary.unshift({ ...last, pinyin: last.pinyin.replace(/(.{2})(.+)/, '$1 $2'), lessonNumber: 0 }); }
    return out;
}

/** 60 tên tệp 01-1.mp3 … 08-4.mp3 (bài 1-7 mỗi bài 8 track, bài 8 có 4 track). */
export const makeAudioNames = () => { const out = []; for (let L = 1; L <= 8; L++) for (let t = 1; t <= (L === 8 ? 4 : 8); t++) out.push(String(L).padStart(2, '0') + '-' + t + '.mp3'); return out; };
export const toFiles = (names) => names.map(name => ({ name, size: 1024 * 200, type: 'audio/mpeg' }));
