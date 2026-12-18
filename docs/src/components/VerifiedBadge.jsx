import { verifiedKind, VERIFIED_INFO } from '../config/verified.js';

// Đường viền "con dấu" 12 cánh (admin) và khiên 8 cánh (kỳ cựu) vẽ bằng 1 path để nhẹ và sắc nét ở mọi cỡ (viewBox 24).
const SEAL12 = (() => { const p = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 9.2 : 11, a = Math.PI * i / 12 - Math.PI / 2; p.push((i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2)); } return p.join('') + 'Z'; })();
const STAR8 = (() => { const p = []; for (let i = 0; i < 16; i++) { const r = i % 2 ? 8.6 : 11, a = Math.PI * i / 8 - Math.PI / 2; p.push((i ? 'L' : 'M') + (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2)); } return p.join('') + 'Z'; })();

/** Logo xác minh. kind: 'admin' (tích xanh) | 'veteran' (tích vàng kỳ cựu). Hoặc truyền uid để tự suy ra. */
export function VerifiedBadge({ kind, uid, size = 14, className = '' }) {
    const k = kind || verifiedKind(uid); if (!k) return null;
    const label = VERIFIED_INFO[k].label, adm = k === 'admin';
    return (
        <span className={'tk-verified inline-flex flex-shrink-0 align-middle ' + className} role="img" aria-label={label} title={label} data-verified={k} style={{ width: size, height: size, lineHeight: 0 }}>
            <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
                <defs>
                    <linearGradient id={'tkvg-' + k} x1="0" y1="0" x2="1" y2="1">{adm ? <><stop offset="0" stopColor="#6ee7b7" /><stop offset="0.55" stopColor="#10b981" /><stop offset="1" stopColor="#047857" /></> : <><stop offset="0" stopColor="#fde68a" /><stop offset="0.55" stopColor="#f59e0b" /><stop offset="1" stopColor="#b45309" /></>}</linearGradient>
                </defs>
                <path d={adm ? SEAL12 : STAR8} fill={'url(#tkvg-' + k + ')'} stroke={adm ? '#022c22' : '#451a03'} strokeWidth="0.8" strokeLinejoin="round" />
                <circle cx="12" cy="12" r={adm ? 7 : 6.4} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth="0.7" />
                {adm
                    ? <path d="M7.9 12.4l2.7 2.7 5.5-5.9" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    : <><path d="M12 6.6l1.55 3.2 3.5.45-2.55 2.45.65 3.5L12 14.5l-3.15 1.7.65-3.5L6.95 10.25l3.5-.45z" fill="#fff" stroke="#78350f" strokeWidth="0.5" strokeLinejoin="round" /></>}
            </svg>
        </span>
    );
}
