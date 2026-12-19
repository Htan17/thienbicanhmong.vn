import { T, setLang, useLang } from '../../lib/i18n.js';

// Biểu tượng nhà cung cấp (SVG nội tuyến — không phụ thuộc ảnh/CDN, vẫn hiện khi mạng yếu).
const ICONS = {
    google: <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>,
    twitter: <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path fill="#000" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>,
    yahoo: <span className="w-4 h-4 inline-flex items-center justify-center text-[13px] font-black leading-none" style={{ color: '#6001d2' }} aria-hidden="true">Y!</span>,
    microsoft: <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>,
};
const PROVIDERS = [['google', 'Google'], ['twitter', 'X'], ['yahoo', 'Yahoo'], ['microsoft', 'Microsoft']];

export function LoginScreen({ auth, theme }) {
    const lang = useLang();
    const { agreeTerms, authBusy, authMode, busyProv, handleEmailAuth, handleForgotPassword, handleSocialLogin, password, regMethod, setAgreeTerms, setAuthMode, setPassword, setRegMethod, setShowPwd, setUsername, showPwd, username } = auth;
    const { setThemeAction, setUiModeAction, themeMode, uiMode } = theme;
    const isReg = authMode === 'register', byEmail = isReg && regMethod === 'email';
    const onEnter = (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (!authBusy) handleEmailAuth(); } };
    const termsLink = <a href="dieu-khoan.html" target="_blank" rel="noopener noreferrer" className="text-yellow-500 font-bold underline hover:text-white">{T('Điều Khoản Dịch Vụ & Chính Sách Bảo Mật', 'Terms of Service & Privacy Policy')}</a>;
    return (
        <div className="tkbc-auth">
            {/* Cột thương hiệu: chỉ hiện từ 768px trở lên (CSS), mobile giữ bố cục 1 cột như cũ. */}
            <aside className="tkbc-auth-brand" aria-hidden="true">
                <div className="tkbc-auth-glow"></div>
                <img src="icons/logo-320.webp" width="224" height="224" alt="" className="tkbc-auth-brand-logo" />
                <h2 className="tkbc-auth-brand-title font-playfair">THIÊN KIÊU<span>BÍ CẢNH</span></h2>
                <p className="tkbc-auth-brand-desc">{T('Nền tảng tự học ngoại ngữ qua video: phụ đề song ngữ, Pinyin/Romaji, dịch từng câu, luyện viết chữ Hán và ải Bí Tịch. Tu luyện mỗi ngày, thăng cấp từng bước.', 'A self-study language platform built on video: bilingual subtitles, Pinyin/Romaji, sentence-by-sentence translation, hanzi writing practice and Bí Tịch quizzes. Train daily, rank up step by step.')}</p>
                <ul className="tkbc-auth-chips">
                    <li>{T('🎬 Học qua video', '🎬 Learn by video')}</li>
                    <li>{T('🏯 Bí Tịch luyện đề', '🏯 Bí Tịch quizzes')}</li>
                    <li>{T('🤖 AI Sư Phụ', '🤖 AI Mentor')}</li>
                </ul>
            </aside>
        <div className="tkbc-auth-card w-full max-w-sm max-h-full overflow-y-auto bg-zinc-900 border-2 border-yellow-600 p-6 sm:p-8 text-center shadow-[0_0_40px_rgba(255,223,0,0.15)] animate-fadeIn" style={{ overscrollBehavior: 'contain' }}>
            <div className="flex flex-wrap justify-center gap-1 mb-3" data-noterm>
                <div className="flex gap-1" role="radiogroup" aria-label={T('Chế độ giao diện', 'Interface mode')}>
                    {[['study', T('📘 Học tập', '📘 Study')], ['thienkieu', T('🏯 Bí Tịch', '🏯 Classic')]].map(([m, lb]) => (
                        <button key={m} role="radio" aria-checked={uiMode === m} onClick={() => setUiModeAction(m)} className={`px-3 py-1.5 min-h-[36px] text-[10px] font-black border ${uiMode === m ? 'border-yellow-500 text-yellow-400 bg-yellow-900/20' : 'border-zinc-700 text-zinc-500'}`}>{lb}</button>))}
                </div>
                <button onClick={() => setThemeAction(themeMode === 'dark' ? 'light' : themeMode === 'light' ? 'auto' : 'dark')} className="px-3 py-1.5 min-h-[36px] text-[10px] font-black border border-zinc-700 text-zinc-300" title={T('Đổi giao diện sáng/tối', 'Switch light/dark')} aria-label={T('Đổi giao diện sáng/tối', 'Switch light/dark')}>{themeMode === 'dark' ? '🌙' : themeMode === 'light' ? '☀️' : '🖥️'}</button>
                <div className="flex gap-1" role="radiogroup" aria-label="Language / Ngôn ngữ">
                    {[['vi', 'VI'], ['en', 'EN']].map(([l, lb]) => (
                        <button key={l} role="radio" aria-checked={lang === l} lang={l} onClick={() => setLang(l)} className={`px-2.5 py-1.5 min-h-[36px] text-[10px] font-black border ${lang === l ? 'border-yellow-500 text-yellow-400 bg-yellow-900/20' : 'border-zinc-700 text-zinc-500'}`}>{lb}</button>))}
                </div>
            </div>
            <p className="text-[10px] text-zinc-400 leading-relaxed mb-4 pb-3 border-b border-zinc-800">
                {T('Bằng việc đăng nhập hoặc tạo tài khoản, bạn đồng ý với ', 'By signing in or creating an account, you agree to the ')}{termsLink}{T('. Đây là dự án phi thương mại, bổ trợ tự học.', '. This is a non-commercial self-study companion project.')}
            </p>
            <img src="icons/logo-320.webp" width="112" height="112" alt="Thiên Kiêu Bí Cảnh" className="tkbc-card-logo mx-auto mb-3 rounded-[26px] shadow-[0_0_28px_rgba(234,179,8,0.35)]" />
            <h1 className="tkbc-card-title text-4xl font-black text-yellow-500 font-playfair italic mb-2 drop-shadow-[0_0_8px_rgba(255,223,0,0.5)]">THIÊN KIÊU</h1>
            <p className="text-[10px] text-zinc-400 uppercase font-black tracking-widest mb-5">{isReg ? T('Tạo tài khoản', 'Create account') : T('Đăng nhập', 'Sign in')}</p>

            {isReg && (
                <div className="grid grid-cols-2 gap-1 mb-4" role="tablist" aria-label={T('Cách đăng ký', 'Sign-up method')}>
                    {[['name', T('Tên đăng nhập', 'Username')], ['email', 'Email']].map(([m, lb]) => (
                        <button key={m} role="tab" aria-selected={regMethod === m} onClick={() => setRegMethod(m)} className={`py-2 min-h-[40px] text-[11px] font-black border ${regMethod === m ? 'border-yellow-500 text-yellow-400 bg-yellow-900/20' : 'border-zinc-700 text-zinc-500'}`}>{lb}</button>))}
                </div>
            )}

            <div className="space-y-3 mb-5">
                <input className="w-full bg-black border border-yellow-700 p-4 text-base text-center text-yellow-500 font-bold outline-none focus:border-yellow-400 transition-colors" placeholder={byEmail ? T('Email (vd: ten@gmail.com)', 'Email (e.g. name@gmail.com)') : isReg ? T('Tên đăng nhập (a-z, 0-9)', 'Username (a-z, 0-9)') : T('Tên đăng nhập hoặc Email', 'Username or email')}
                    value={username} onChange={e => setUsername(e.target.value)} onKeyDown={onEnter} autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode={byEmail ? 'email' : 'text'} autoComplete={isReg ? (byEmail ? 'email' : 'username') : 'username'} aria-label={byEmail ? 'Email' : T('Tên đăng nhập', 'Username')} />
                {isReg && !byEmail && <p className="text-[10px] text-zinc-500 italic -mt-1">{T('Chỉ dùng chữ không dấu (a-z) và số, không khoảng trắng. VD: "tieulong99". Tên này không tự khôi phục được mật khẩu — muốn khôi phục hãy chọn Email hoặc liên kết thêm email trong Hồ sơ.', 'Letters (a-z) and digits only, no spaces. E.g. "alex99". A username cannot recover its password by email — choose Email, or link an email later in Profile.')}</p>}
                {byEmail && <p className="text-[10px] text-zinc-500 italic -mt-1">{T('Chúng tôi sẽ gửi thư xác minh. Có email thật thì quên mật khẩu vẫn tự khôi phục được.', 'We will send a verification email. With a real email you can always reset a forgotten password.')}</p>}
                <div className="relative w-full flex items-center">
                    <input className="w-full bg-black border border-yellow-700 p-4 pr-12 text-base text-center text-yellow-500 font-bold outline-none focus:border-yellow-400 transition-colors" type={showPwd ? 'text' : 'password'} placeholder={T('Mật khẩu', 'Password')} value={password} onChange={e => setPassword(e.target.value)} onKeyDown={onEnter} autoComplete={isReg ? 'new-password' : 'current-password'} aria-label={T('Mật khẩu', 'Password')} />
                    <button type="button" onClick={() => setShowPwd(!showPwd)} aria-label={showPwd ? T('Ẩn mật khẩu', 'Hide password') : T('Hiện mật khẩu', 'Show password')} aria-pressed={showPwd} className="absolute right-2 w-9 h-9 text-zinc-500 hover:text-yellow-500 text-lg transition-colors" data-noterm>{showPwd ? '👁️' : '🙈'}</button>
                </div>
            </div>
            {isReg && (
                <label className="flex items-start gap-2 text-left text-[11px] text-zinc-300 leading-relaxed mb-4 cursor-pointer">
                    <input type="checkbox" className="mt-0.5 w-4 h-4" checked={agreeTerms} onChange={e => setAgreeTerms(e.target.checked)} />
                    <span>{T('Tôi đã đọc và đồng ý với ', 'I have read and agree to the ')}{termsLink}.</span>
                </label>
            )}
            <button onClick={handleEmailAuth} disabled={!!authBusy} aria-busy={!!authBusy} className="w-full disabled:opacity-60 disabled:cursor-wait bg-gradient-to-r from-yellow-700 via-yellow-500 to-yellow-700 text-black py-4 min-h-[48px] font-black text-sm uppercase mb-2 hover:scale-[1.02] shadow-lg">{authBusy ? T('ĐANG XỬ LÝ…', 'PROCESSING…') : (isReg ? T('TẠO TÀI KHOẢN', 'CREATE ACCOUNT') : T('ĐĂNG NHẬP', 'SIGN IN'))}</button>
            <div className="relative flex py-3 items-center"><div className="flex-grow border-t border-zinc-700"></div><span className="flex-shrink-0 mx-3 text-[10px] text-zinc-500 uppercase font-black tracking-widest">{isReg ? T('Hoặc đăng ký nhanh bằng', 'Or sign up with') : T('Hoặc tiếp tục với', 'Or continue with')}</span><div className="flex-grow border-t border-zinc-700"></div></div>
            <div className="grid grid-cols-2 gap-2" data-noterm>
                {PROVIDERS.map(([k, name]) => (
                    <button key={k} onClick={() => handleSocialLogin(k)} disabled={!!busyProv || !!authBusy} aria-label={(isReg ? T('Đăng ký bằng ', 'Sign up with ') : T('Đăng nhập bằng ', 'Sign in with ')) + name} className="bg-white text-black py-3 min-h-[44px] font-black text-xs flex items-center justify-center gap-2 hover:scale-[1.02] shadow-md disabled:opacity-60">
                        {ICONS[k]}<span>{busyProv === k ? '…' : name}</span>
                    </button>))}
            </div>
            <button type="button" className="block w-full text-[11px] text-zinc-400 mt-5 py-2 min-h-[40px] uppercase font-bold tracking-wider hover:text-white" onClick={() => setAuthMode(isReg ? 'login' : 'register')}>{isReg ? T('Đã có tài khoản? Đăng nhập', 'Already have an account? Sign in') : T('Chưa có tài khoản? Tạo ngay', 'No account yet? Create one')}</button>
            {!isReg && <button type="button" className="block w-full text-[10px] text-cyan-500/90 py-1.5 font-bold tracking-wider hover:text-cyan-300" onClick={handleForgotPassword}>{T('Quên mật khẩu?', 'Forgot password?')}</button>}
        </div>
        </div>
    );
}
