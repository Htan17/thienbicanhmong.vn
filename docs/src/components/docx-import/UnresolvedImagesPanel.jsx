// Danh sách ảnh CHƯA gắn câu nào (không tự đoán). Người dùng chọn câu cho từng ảnh.
export const UnresolvedImagesPanel = ({ items, dataOf, sizeOf, byId, onZoom, onAssign, questions = [], onQuickAssign, onDismiss, onDismissAll }) => {
    if (!items.length) return null;
    return (
        <div className="border border-orange-600/60 bg-orange-950/20 p-3 space-y-2" data-testid="docx-unresolved">
            <p className="text-[11px] font-black text-orange-300 uppercase">Ảnh chưa gắn ({items.length})</p>
            <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] text-orange-200/80">Các ảnh này chưa được gắn với câu hỏi. Nếu không gán, chúng sẽ KHÔNG được lưu. Bạn có thể gán nhanh vào câu gợi ý hoặc bỏ qua ảnh.</p>
                {onDismissAll && items.length > 1 && <button type="button" onClick={onDismissAll} className="shrink-0 text-[9px] border border-zinc-600 text-zinc-300 px-2 py-1 font-black uppercase" data-testid="docx-dismiss-all">Bỏ qua tất cả</button>}
            </div>
            <div className="flex flex-wrap gap-2">
                {items.map(u => {
                    const im = byId[u.id]; const ok = im && im.readable; const qi = u.nearQ ? questions.findIndex(q => q.id === u.nearQ) : -1;
                    return (
                        <div key={u.id} className="border border-zinc-700 bg-black/50 p-1.5 w-[148px]">
                            {ok ? <img src={dataOf(u.id)} alt={u.id} className="w-full h-20 object-contain bg-black cursor-zoom-in" onClick={() => onZoom(dataOf(u.id))} />
                                : <div className="w-full h-20 flex items-center justify-center text-[9px] text-red-300 bg-black text-center px-1">Không đọc được ảnh</div>}
                            {u.place && <p className="text-[9px] text-sky-200 mt-1 leading-snug font-bold" data-testid="docx-unresolved-place">📍 {u.place}</p>}
                            <p className="text-[9px] text-zinc-400 mt-1 leading-snug">{u.reason}{ok ? ` · ${sizeOf(u.id)}` : ''}</p>
                            <div className="flex flex-wrap gap-1 mt-1">
                                {ok && qi >= 0 && onQuickAssign && <button type="button" onClick={() => onQuickAssign(u.id, qi)} className="text-[9px] border border-emerald-600 text-emerald-300 px-1.5 py-0.5 font-bold" data-testid="docx-quick-assign">Gán vào Câu {qi + 1}</button>}
                                {ok && <button type="button" onClick={() => onAssign(u.id)} className="text-[9px] border border-sky-700 text-sky-300 px-1.5 py-0.5">Gán vào câu…</button>}
                                {onDismiss && <button type="button" onClick={() => onDismiss(u.id)} className="text-[9px] border border-zinc-600 text-zinc-300 px-1.5 py-0.5" data-testid="docx-dismiss">Bỏ qua</button>}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
