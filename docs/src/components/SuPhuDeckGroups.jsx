// Danh sách bộ từ dạng NHÓM GỌN (giống "Chọn đề / Theo phần" ở Tàng Kinh Các): 18 bài HSK = 1 hàng thu gọn,
// mở ra là lưới ô bài (tự co giãn theo bề ngang) + nút "Học bài tiếp theo" + bảng tổng kết mức thành thạo. Bộ lẻ vẫn hiện khung riêng như cũ.
import { groupDecks, tileLabel, verdictOf, nextLesson, sumGroup } from '../lib/deckGroups.js';
const { useState } = React;

const SEG = ['#52525b', '#f59e0b', '#06b6d4', '#10b981']; // chưa học · đang học · ôn tập · thành thạo
export const SegBar = ({ sb, total, h = 6, label }) => { const n = Math.max(1, total || 0);
    return <div className="flex w-full overflow-hidden bg-zinc-800" style={{ height: h }} role="img" aria-label={label || ('Chưa học ' + sb[0] + ', đang học ' + sb[1] + ', ôn tập ' + sb[2] + ', thành thạo ' + sb[3])}>
        {sb.map((v, i) => <div key={i} style={{ width: (v / n * 100) + '%', background: SEG[i] }} />)}</div>; };
export const SegLegend = () => <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[9px] text-zinc-400">{['Chưa học', 'Đang học', 'Ôn tập', 'Thành thạo'].map((n, i) => <span key={n}><i className="inline-block w-2 h-2 mr-0.5 align-middle" style={{ background: SEG[i] }} />{n}</span>)}</div>;

export const DeckGroups = ({ decks, renderDeck, cardsOf, onLearn, onPath, onSrs, onRemoveGroup, playSfx, Bar }) => {
    const [open, setOpen] = useState(() => { try { return localStorage.getItem('suphu_grp_open_v1') || ''; } catch (e) { return ''; } });
    const [sel, setSel] = useState({}), [gtab, setGtab] = useState({});
    const entries = groupDecks(decks);
    const toggle = k => { const v = open === k ? '' : k; setOpen(v); try { localStorage.setItem('suphu_grp_open_v1', v); } catch (e) {} playSfx && playSfx('CLICK'); };
    return <div className="space-y-2">{entries.map(e => {
        if (e.type === 'single') return <div key={e.deck.id}>{renderDeck(e.deck)}</div>;
        const g = e, t = sumGroup(g.items), isOpen = open === g.key, tab = gtab[g.key] || 'pick', nx = nextLesson(g.items), uniq = new Set(g.items.flatMap(d => (cardsOf(d.id) || []).map(c => c.id))).size, selD = g.items.find(d => d.id === sel[g.key]);
        const pickTab = k => { setGtab(o => ({ ...o, [g.key]: k })); playSfx && playSfx('TAB'); };
        const bigBtn = (() => {
            if (nx) { const lb = tileLabel(nx, g.name);
                return nx.unl > 0 ? { cls: 'bg-blue-600 text-white', t: '📖 HỌC TỪ ' + lb.toUpperCase() + ' (' + nx.unl + ' TỪ MỚI)', f: () => onLearn(nx.id) }
                    : { cls: 'bg-purple-500 text-black', t: '⚔️ VÀO ẢI HỌC THUỘC ' + lb.toUpperCase() + ' (CÒN ' + nx.remaining + ' TỪ)', f: () => onPath(nx.id) }; }
            const dd = g.items.find(d => d.due > 0);
            return dd ? { cls: 'bg-emerald-500 text-black', t: '⌨️ ÔN LỊCH SRS ' + tileLabel(dd, g.name).toUpperCase() + ' (' + dd.due + ' ĐẾN HẠN)', f: () => onSrs(dd.id) }
                : { cls: 'border border-emerald-700 text-emerald-300', t: '🏆 ĐÃ THUỘC LÒNG CẢ GIÁO TRÌNH', f: null }; })();
        const weakWords = isOpen && tab === 'sum' ? g.items.flatMap(d => (cardsOf(d.id) || []).filter(c => c.lapses > 0).map(c => ({ ...c, _l: tileLabel(d, g.name) }))).sort((a, b) => b.lapses - a.lapses || a.reviewLevel - b.reviewLevel).slice(0, 8) : [];
        const needReview = isOpen && tab === 'sum' ? g.items.filter(d => { const k = verdictOf(d).k; return d.sb[0] < d.n && k !== 'master'; }).sort((a, b) => a.pct - b.pct).slice(0, 3) : [];
        return <div key={g.key} className="border border-zinc-800 bg-black/40">
            <div className="flex items-stretch">
                <button onClick={() => toggle(g.key)} aria-expanded={isOpen} className="flex-1 min-w-0 text-left px-2.5 py-2 min-h-[48px] space-y-1">
                    <p className="text-xs font-black text-white truncate">{isOpen ? '▼' : '▶'} {g.name} <span className="text-[10px] text-zinc-400 font-bold">· {t.doneLessons}/{t.lessons} bài thành thạo · {uniq} từ{t.sb[0] ? ' · ' + t.sb[0] + ' chưa học' : ''}</span></p>
                    <p className="text-[9px] font-black text-fuchsia-300">🤖 AI phân tích từ giáo trình · nghĩa có thể lệch sách, bấm ✏️ để sửa</p>
                    <SegBar sb={t.sb} total={t.n} h={4} /></button>
                <button onClick={() => onRemoveGroup(g.name, g.items)} aria-label={'Xoá cả nhóm ' + g.name} className="px-3 min-w-[44px] text-red-400 border-l border-zinc-800">🗑</button>
            </div>
            {isOpen && <div className="p-1.5 space-y-2 border-t border-zinc-800">
                <div className="grid grid-cols-2 gap-1">{[['pick', '📚 Chọn bài'], ['sum', '📊 Tổng kết']].map(([k, n]) => <button key={k} onClick={() => pickTab(k)} aria-pressed={tab === k} className={'py-2 min-h-[40px] text-[11px] font-black border ' + (tab === k ? 'bg-emerald-600 text-black border-emerald-500' : 'border-zinc-700 text-zinc-400')}>{n}</button>)}</div>
                <button disabled={!bigBtn.f} onClick={() => bigBtn.f && bigBtn.f()} className={'w-full py-3 min-h-[48px] text-[11px] font-black ' + bigBtn.cls}>{bigBtn.t}</button>
                {tab === 'pick' && <>
                    <div className="sp-tiles">{g.items.map(d => { const v = verdictOf(d), on = sel[g.key] === d.id;
                        return <button key={d.id} onClick={() => { setSel(o => ({ ...o, [g.key]: on ? '' : d.id })); playSfx && playSfx('CLICK'); }} aria-pressed={on} className={'text-left border p-1.5 min-w-0 space-y-0.5 ' + (on ? 'border-yellow-400 bg-yellow-950/20' : 'border-blue-900/70 bg-black/50')}>
                            <p className="flex justify-between gap-1 text-[11px] font-black text-white"><span className="truncate">{tileLabel(d, g.name)}</span><span className={v.cls}>{v.k === 'master' ? '✓' : ''}</span></p>
                            <p className="text-[10px] text-zinc-400 truncate">{d.n} từ{d.unl ? ' · ' + d.unl + ' mới' : ''}{d.due ? ' · ' + d.due + ' ôn' : ''}</p>
                            <SegBar sb={d.sb} total={d.n} h={3} /></button>; })}</div>
                    <SegLegend />
                    {selD && <div className="border-t border-yellow-700/50 pt-2 space-y-1"><div className="flex justify-between items-center"><p className="text-[10px] font-black text-yellow-400 uppercase">{tileLabel(selD, g.name)} · {selD.name}</p><button onClick={() => setSel(o => ({ ...o, [g.key]: '' }))} className="text-[10px] text-zinc-400 px-2 min-h-[32px]">✕ ĐÓNG</button></div>{renderDeck(selD)}</div>}
                </>}
                {tab === 'sum' && <div className="space-y-2">
                    <div className="space-y-1.5">
                        <Bar pct={t.n ? t.sb[3] / t.n * 100 : 0} color="#10b981" h={7} label="🏆 Thành thạo (cấp nhớ 7/7)" right={t.sb[3] + '/' + t.n + ' từ'} />
                        <Bar pct={t.n ? (t.n - t.sb[0]) / t.n * 100 : 0} color="var(--sp-a)" h={6} label="📖 Đã học (không còn là từ mới)" right={(t.n - t.sb[0]) + '/' + t.n + ' từ'} />
                        <Bar pct={t.pct} color="var(--sp-c)" h={6} label="🧠 Độ ghi nhớ trung bình" right={t.pct + '%'} />
                        <Bar pct={t.n ? t.path / t.n * 100 : 0} color="var(--sp-b)" h={6} label="🏯 Thuộc lòng qua 4 ải" right={t.path + '/' + t.n + ' từ'} /></div>
                    <SegLegend />
                    <div className="overflow-x-auto"><table className="w-full text-[10px] text-left border-collapse min-w-[300px]">
                        <thead><tr className="text-zinc-500 uppercase border-b border-zinc-700"><th className="py-1 pr-1">Bài</th><th className="px-1 text-right">Từ</th><th className="px-1 text-right text-zinc-400">Mới</th><th className="px-1 text-right text-amber-400">Học</th><th className="px-1 text-right text-cyan-400">Ôn</th><th className="px-1 text-right text-emerald-400">Thạo</th><th className="px-1 text-right">Nhớ</th><th className="pl-1">Mức</th></tr></thead>
                        <tbody>{g.items.map(d => { const v = verdictOf(d);
                            return <tr key={d.id} onClick={() => { setSel(o => ({ ...o, [g.key]: d.id })); pickTab('pick'); }} className="border-b border-zinc-800/80 cursor-pointer active:bg-zinc-800/60">
                                <td className="py-1.5 pr-1 font-black text-white whitespace-nowrap">{tileLabel(d, g.name)}</td><td className="px-1 text-right text-zinc-300">{d.n}</td>
                                <td className="px-1 text-right text-zinc-400">{d.sb[0]}</td><td className="px-1 text-right text-amber-300">{d.sb[1]}</td><td className="px-1 text-right text-cyan-300">{d.sb[2]}</td><td className="px-1 text-right text-emerald-300">{d.sb[3]}</td>
                                <td className="px-1 text-right text-zinc-300">{d.pct}%</td><td className={'pl-1 font-black whitespace-nowrap ' + v.cls}>{v.label}</td></tr>; })}</tbody>
                        <tfoot><tr className="font-black text-white"><td className="py-1.5 pr-1">Tổng</td><td className="px-1 text-right">{t.n}</td><td className="px-1 text-right">{t.sb[0]}</td><td className="px-1 text-right">{t.sb[1]}</td><td className="px-1 text-right">{t.sb[2]}</td><td className="px-1 text-right">{t.sb[3]}</td><td className="px-1 text-right">{t.pct}%</td><td /></tr></tfoot></table></div>
                    <p className="text-[9px] text-zinc-500">Từ có ở nhiều bài được tính ở từng bài. Bấm vào 1 dòng để mở bài đó. “Thạo” = từ đã đạt cấp nhớ tối đa theo lịch ôn cách quãng.</p>
                    {needReview.length > 0 && <div className="border border-orange-900/60 bg-orange-950/10 p-2 space-y-1"><p className="text-[10px] font-black text-orange-300 uppercase">Nên ôn lại trước</p>
                        {needReview.map(d => <button key={d.id} onClick={() => { setSel(o => ({ ...o, [g.key]: d.id })); pickTab('pick'); }} className="w-full flex justify-between text-[11px] text-zinc-200 py-1 min-h-[32px] text-left"><span>{tileLabel(d, g.name)} · {verdictOf(d).label}</span><span className="text-orange-300">nhớ {d.pct}%</span></button>)}</div>}
                    {weakWords.length > 0 && <div className="border border-red-900/60 bg-red-950/10 p-2 space-y-0.5"><p className="text-[10px] font-black text-red-300 uppercase">Từ hay quên nhất</p>
                        {weakWords.map(c => <p key={c.id} className="text-[11px] text-zinc-200 break-words">{c.original} <span className="text-zinc-400">= {c.translated}</span> <span className="text-red-400">· sai {c.lapses} · {c._l}</span></p>)}</div>}
                </div>}
            </div>}
        </div>; })}</div>;
};
