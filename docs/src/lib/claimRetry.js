// Nhận thưởng khi mạng chập chờn: lỗi MẠNG thì hỏi người dùng có thử lại không. Lỗi khác (hết trần, Rules từ chối…)
// ném ra ngay cho nơi gọi báo. `run` phải dùng CÙNG mã yêu cầu ở mọi lần gọi để không nhận trùng.
const NET = /^(offline|unavailable|deadline-exceeded)$/;
export const isRetryable = (e) => !!e && NET.test(String(e.code || '').replace(/^firestore\//, ''));

export async function claimWithRetry(run, ask) {
    for (;;) {
        try { return await run(); } catch (e) {
            if (!isRetryable(e)) throw e;
            const again = await (ask || window.askConfirm)('Mất kết nối nên chưa nhận được phần thưởng.\nKiểm tra mạng rồi bấm XÁC NHẬN để thử lại, hoặc HUỶ để bỏ qua.');
            if (!again) throw e;
        }
    }
}
