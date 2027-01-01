
export function SeasonRewardModal({ leaderboard }) {
    const { seasonRewardModal, setSeasonRewardModal } = leaderboard;
    return (
        <div className="absolute inset-0 bg-black/90 z-[300] flex items-center justify-center p-4 overflow-y-auto animate-fadeIn" role="dialog" aria-modal="true" aria-label="Nhận thưởng mùa giải">
            <div className="tkbc-prize">
                <div className="text-4xl tkbc-done-icon">🏆</div>
                <h3 className="text-xl font-black text-cyan-300 mt-1 uppercase font-playfair tracking-widest">Tổng Kết Mùa Giải</h3>
                <span className="tkbc-prize-rank">HẠNG {seasonRewardModal.rank} · THIÊN BẢNG</span>
                <p className="text-zinc-300 text-[11px] mt-2 italic">Ngài đã xuất sắc lọt vào bảng vàng mùa trước!</p>
                <div className="tkbc-prize-grid">
                    <div className="tkbc-prize-item"><i>💎</i><b className="text-cyan-300">+{seasonRewardModal.s}</b><span className="text-[9px] uppercase text-zinc-400">Linh Thạch</span></div>
                    <div className="tkbc-prize-item"><i>⭐</i><b className="text-yellow-400">+{seasonRewardModal.f}</b><span className="text-[9px] uppercase text-zinc-400">Danh Vọng</span></div>
                </div>
                <button onClick={() => setSeasonRewardModal(null)} className="tkbc-prize-btn">Đã cộng thưởng · Đóng</button>
            </div>
        </div>
    );
}
