// Tiện ích THUẦN cho luồng đăng nhập: giới hạn thời gian + khóa chống bấm trùng. Không phụ thuộc Firebase/React nên test được bằng Node.

/** Chạy một promise với thời hạn. Quá hạn -> reject Error({ code }) để UI báo lỗi rõ ràng. Luôn dọn timer. */
export const withTimeout = (promise, ms, code = 'auth/timeout') => new Promise((resolve, reject) => {
    const t = setTimeout(() => { const e = new Error('Hết thời gian chờ (' + Math.round(ms / 1000) + ' giây).'); e.code = code; reject(e); }, ms);
    Promise.resolve(promise).then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
});

/**
 * Khóa "một lần một việc": run(fn) bỏ qua (trả undefined) nếu đang có việc chạy; luôn nhả khóa ở finally,
 * kể cả khi fn ném lỗi hay treo rồi hết hạn. onChange(busy) để cập nhật state giao diện.
 */
export const createSingleFlight = (onChange = () => {}) => {
    let busy = false;
    return {
        isBusy: () => busy,
        run: async (fn) => {
            if (busy) return undefined;
            busy = true; try { onChange(true); } catch (e) {}
            try { return await fn(); }
            finally { busy = false; try { onChange(false); } catch (e) {} }
        },
    };
};

// Giới hạn thời gian (ms) cho từng loại thao tác đăng nhập.
export const AUTH_TIMEOUT = Object.freeze({ password: 20000, popup: 90000, profileRead: 6000, profileWatchdog: 15000 });
