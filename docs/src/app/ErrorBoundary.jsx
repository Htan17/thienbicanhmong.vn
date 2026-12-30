// Khung bắt lỗi render: một lỗi bất ngờ (kể cả do mất mạng giữa chừng) không còn làm trắng màn hình
// mà hiện thông báo thân thiện + nút tải lại.
export class ErrorBoundary extends React.Component {
    constructor(props) { super(props); this.state = { failed: false, detail: '' }; }
    static getDerivedStateFromError(err) { return { failed: true, detail: String((err && (err.message || err)) || '').slice(0, 160) }; }
    componentDidCatch(err) { try { console.warn('[TKBC] Lỗi giao diện:', err); } catch (e) {} }
    render() {
        if (!this.state.failed) return this.props.children;
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        const box = { minHeight: '100%', height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--tk-bg,#000)', padding: 24, boxSizing: 'border-box', fontFamily: 'system-ui, sans-serif' };
        const card = { maxWidth: 340, width: '100%', textAlign: 'center', border: '1px solid var(--tk-line,#3f3f46)', borderRadius: 14, background: 'var(--tk-surface,#18181b)', padding: 22, color: 'var(--tk-ink,#e4e4e7)' };
        const btn = { marginTop: 16, width: '100%', background: 'var(--tk-accent-fill,#eab308)', color: 'var(--tk-ink-on-accent,#000)', border: 'none', borderRadius: 10, padding: '11px 14px', fontWeight: 900, fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', cursor: 'pointer' };
        return React.createElement('div', { style: box },
            React.createElement('div', { style: card },
                React.createElement('h2', { style: { margin: 0, fontSize: 17, color: 'var(--tk-accent-ink,#facc15)' } }, offline ? 'Đang ngoại tuyến' : 'Có lỗi xảy ra'),
                React.createElement('p', { style: { fontSize: 13, lineHeight: 1.6, color: 'var(--tk-ink-soft,#a1a1aa)', margin: '10px 0 0' } }, offline ? 'Mất kết nối mạng nên ứng dụng tạm dừng. Hãy kiểm tra mạng rồi tải lại.' : 'Ứng dụng gặp sự cố ngoài ý muốn. Dữ liệu đã lưu của bạn không bị ảnh hưởng. Hãy tải lại trang.'),
                this.state.detail ? React.createElement('p', { style: { fontSize: 10, color: 'var(--tk-ink-soft,#71717a)', margin: '10px 0 0', wordBreak: 'break-all' } }, 'Chi tiết kỹ thuật: ' + this.state.detail) : null,
                React.createElement('button', { style: btn, onClick: () => window.location.reload() }, 'Tải lại')));
    }
}
