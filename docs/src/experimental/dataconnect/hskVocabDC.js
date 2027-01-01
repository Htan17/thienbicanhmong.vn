// 🧪 Client THỬ NGHIỆM cho Firebase Data Connect (bảng HskVocab). TÁCH BIỆT hoàn toàn với Firestore/Auth/Hosting của app:
//  - không import firebase SDK, không import bất kỳ service Firestore nào; chỉ gọi REST của Data Connect.
//  - token đăng nhập do NƠI GỌI truyền vào qua getIdToken() (vd () => firebase.auth().currentUser.getIdToken()).
// Dùng thử: import { createHskVocabClient } from './hskVocabDC.js'
export const DC_CONFIG = { project: 'thienbicanhmong', location: 'asia-southeast1', service: 'thienbicanhmong-service', connector: 'example' };

export const dcUrl = (kind, cfg = DC_CONFIG) =>
    `https://firebasedataconnect.googleapis.com/v1/projects/${cfg.project}/locations/${cfg.location}/services/${cfg.service}/connectors/${cfg.connector}:${kind === 'mutation' ? 'executeMutation' : 'executeQuery'}`;

export const cleanVocab = (v) => {
    const o = { hanzi: String((v && v.hanzi) || '').trim(), pinyin: String((v && v.pinyin) || '').trim(), meaning: String((v && v.meaning) || '').trim(), level: Math.round(Number(v && v.level)) };
    if (!o.hanzi || !o.pinyin || !o.meaning) throw new Error('Thiếu hanzi/pinyin/nghĩa.');
    if (!Number.isFinite(o.level) || o.level < 1 || o.level > 9) throw new Error('Cấp HSK phải từ 1 đến 9.');
    return o;
};

export const createHskVocabClient = ({ getIdToken, fetchImpl, cfg } = {}) => {
    const f = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null), c = cfg || DC_CONFIG;
    const call = async (kind, operationName, variables) => {
        if (!f) throw new Error('Không có fetch.');
        const token = getIdToken ? await getIdToken() : null;
        if (!token) throw new Error('Cần đăng nhập để gọi Data Connect.');
        const r = await f(dcUrl(kind, c), { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ name: `projects/${c.project}/locations/${c.location}/services/${c.service}/connectors/${c.connector}`, operationName, variables }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || (j.errors && j.errors.length)) throw new Error((j.error && j.error.message) || (j.errors && j.errors[0] && j.errors[0].message) || ('Data Connect lỗi ' + r.status));
        return j.data || {};
    };
    return {
        /** ĐỌC: danh sách từ theo cấp HSK. */
        listByLevel: async (level) => (await call('query', 'ListHskVocab', { level: cleanVocab({ hanzi: 'x', pinyin: 'x', meaning: 'x', level }).level })).hskVocabs || [],
        /** GHI: thêm 1 từ. */
        add: async (v) => (await call('mutation', 'CreateHskVocab', cleanVocab(v))).hskVocab_insert,
    };
};
