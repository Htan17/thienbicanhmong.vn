const { useState } = React;

// Sửa nội dung ở PARTS: [màn hình có nút mở (null = không), tiêu đề, đường vào trên điện thoại, trên laptop (null = menu trái), các bước]
const HOME = 'Trang chủ (bấm ← Bí Cảnh) → nút ';
const MENU = 'Nút ☰ góc trên → ';
const PARTS = [
    [null, '🔑 Đăng ký, đăng nhập', 'Màn hình đầu tiên', 'Màn hình đầu tiên', ['Tạo tài khoản bằng tên đăng nhập và mật khẩu (từ 6 ký tự), hoặc đăng nhập nhanh bằng tài khoản liên kết.', 'Quên thì bấm “Quên mật khẩu?”.']],
    ['DASHBOARD', '🏠 Tàng Kinh Các: kho đề', 'Trang chủ (bấm ← Bí Cảnh)', null, ['Có mã: dán vào ô “Mã Bí Tịch / Code quà”, bấm THU.', 'Tạo đề: mở khung tạo, đặt tên, dán câu hỏi, tải .txt/.docx hoặc quét ảnh đề (AI), rồi bấm LƯU TRỮ VÀ CHÉP MÃ.', 'Mẫu: “Câu 1: …”, “A. …”, “B. …”, “Đáp án: A”. Nhiều đáp án: “A,C”. Điền số: “12.5”.', 'Trên bộ đề: ✏️ sửa, 📤 chia sẻ, 🗑 xoá, VÀO ẢI làm bài. Đề tiếng Anh có thể thêm ngữ pháp bằng AI.', 'TẠO HÓA KHÍ VẬN: quay thưởng, tốn 200 💎.']],
    [null, '✍️ Làm bài và Sổ Học Tập', 'Trang chủ → VÀO ẢI', 'Tàng Kinh Các → VÀO ẢI', ['Chọn đáp án rồi bấm Xác Nhận Đáp Án. Bí quá thì bấm 🏳️ Xem Đáp Án.', 'Câu sai tự lưu vào 📚 Sổ Học Tập. Trong sổ còn có câu đánh dấu, ghi chú và từ đã tra.']],
    ['COMMUNITY', '🌐 Cộng Đồng', HOME + 'Cộng Đồng', null, ['Khám phá: tìm, lọc theo loại và môn.', 'DÙNG MÃ đưa đến đúng nơi và điền sẵn mã. Chép: sao chép mã. ♡: thích.', 'Đăng mã: chia sẻ đề của bạn cho mọi người.']],
    ['SUPHU', '🤖 Sư Phụ AI: từ vựng', HOME + 'AI Sư Phụ', null, ['Nhập tài liệu từ vựng để học bằng gõ chữ, hoặc tra từ khi xem video.', 'Ôn thẻ đến hạn, hoặc học thuộc qua 4 ải. Bị ngược từ và nghĩa thì bấm ĐẢO CỘT.', 'Có thể tạo Bí Tịch từ thẻ, chia sẻ bộ thẻ bằng mã hoặc nhận bằng mã.']],
    ['VIDEO_LEARN', '📹 Học Qua Video', HOME + 'Học Qua Video', null, ['Dán link YouTube, chọn chế độ, bấm PHÂN TÍCH. Có mã video thì dán và bấm NHẬP.', 'Xem mục lục để tua, ý chính, ví dụ; bấm Vượt Ải ngay để tự kiểm tra hoặc lưu vào Tàng Kinh Các.']],
    ['EXAM_PATH', '🗺️ Tu Luyện Chi Lộ', HOME + 'Tu Luyện Chi Lộ, hoặc ☰', null, ['Tab Đạo Đồ: chọn nguồn (Bí Tịch có sẵn, giáo trình, môn học), số ngày, độ khó.', 'Học phần của mỗi ngày. Các tab khác xem biểu đồ, bảng bạn bè và danh hiệu thưởng.']],
    ['GAMES', '🎮 Khu Game, Thẻ Vô Cực', HOME + 'Khu Trò Chơi', null, ['Chọn game rồi bấm CHƠI. Lật Thẻ Ghép Nghĩa cần có đủ flashcard.', 'Làm nhiệm vụ ngày, tuần. Học để lấy XP, lên cấp Thẻ Vô Cực rồi bấm NHẬN QUÀ.']],
    [null, '🌳 Thần Mộc', HOME + 'Thần Mộc', null, ['Lần đầu bấm NHẬN HẠT GIỐNG. Học để có điểm sinh trưởng và nước.', 'TƯỚI NƯỚC, đủ điểm thì TIẾN HÓA, có quả thì THU HOẠCH.', 'Ánh sáng theo chuỗi ngày học, nghỉ 1 ngày là tắt.']],
    ['LEADERBOARD', '🏆 Phong Thần Bảng', HOME + 'Thiên Bảng', null, ['Xem thứ hạng. Cần ít nhất 3 bài trong mùa để lên bảng và nhận thưởng.']],
    ['GUILD', '🏯 Tông Môn', MENU + 'Tông Môn', null, ['Lập tông môn (tốn 500 💎) hoặc gia nhập bằng mã, bằng danh sách.', 'Xem thành viên, đổi công trạng lấy phúc lợi. Rời bang tốn 500 💎.']],
    ['SHOP', '🛍️ Cửa Hàng', MENU + 'Cửa Hàng', null, ['Dùng 💎 Linh Thạch, ⭐ Danh Vọng mua khung, màu tên, hào quang, danh hiệu, âm thanh, bùa. Tiền ảo, không đổi ra tiền thật.']],
    [null, '✉️ Thư, 🔔 Thông báo, 🔥 Chuỗi', 'Biểu tượng ở thanh trên cùng', 'Biểu tượng ở thanh trên cùng', ['Thư: nhận lời mời kết bạn, mời vào tông môn.', 'Thông báo: đọc, lọc hoặc xoá.', 'Lỡ chuỗi ngày: học 1 ải trong ngày để khôi phục khi app hỏi.']],
    ['PERSONALIZE', '🎛️ Cá nhân hóa, âm thanh', MENU + 'Cá nhân hóa', null, ['Chọn phong cách “Học tập” nếu thấy từ tu tiên khó hiểu (Tàng Kinh Các thành Thư viện).', 'Chỉnh sáng/tối, màu, cỡ chữ, thông báo, giờ không làm phiền, mục tiêu mỗi ngày.', 'Âm thanh: ☰ → Âm Thanh.']],
    ['PROFILE', '👤 Hồ Sơ', 'Trang chủ → ảnh đại diện', null, ['Đổi ảnh, tên, giới thiệu, mật khẩu.', 'Nhập API Key để dùng tính năng AI. Thêm email thật để khôi phục mật khẩu.']],
];

// Cách làm từng việc: [màn hình, tiêu đề, các bước, ghi chú, ảnh minh hoạ]
const HOW = [
    ['PROFILE', '🔑 Lấy và nhập API Key Gemini miễn phí (làm 1 lần)', ['Bấm “Mở Google AI Studio” bên dưới, đăng nhập tài khoản Google.', 'Bấm “Tạo khóa API” ở góc trên bên phải (ảnh 1).', 'Đặt tên bất kỳ, giữ “Dự án Gemini mặc định”, bấm “Tạo khóa” (ảnh 2).', 'Bấm “Sao chép khóa” (ảnh 3). Key mới thường bắt đầu bằng “AQ.”.', 'Mở Hồ Sơ (điện thoại: bấm ảnh đại diện ở trang chủ), kéo tới mục API Key Gemini, dán vào ô Key 1, bấm Lưu.', 'Bấm Thử Key. Hiện “✓ Hoạt động tốt” là xong. Key 2 không bắt buộc.'], 'Google chỉ cho người từ 18 tuổi trở lên dùng API Key. Key giống mật khẩu: không gửi cho ai, không đăng ảnh có Key; lỡ lộ thì xoá và tạo Key mới.', ['icons/g/key-ai-a.webp', 'icons/g/key-ai-b.webp', 'icons/g/key-ai-c.webp']],
    ['VIDEO_LEARN', '📹 Học từ video YouTube', ['Mở Học Qua Video, dán link vào ô “Dán link YouTube vào đây”.', 'Chọn Tự nhận biết, Ngoại ngữ hoặc Môn học. Không chắc thì để Tự nhận biết.', 'Bấm PHÂN TÍCH và chờ.', 'Đọc tóm tắt; bấm mục lục để tua; bấm vào từ trong phụ đề để tra nghĩa.', 'Kéo xuống Ải Bí Tịch, đặt tên, bấm ⚔️ Vượt Ải ngay hoặc 📥 Lưu vào Tàng Kinh Các.', 'Muốn xem lại bài video: bấm LƯU BÍ TỊCH để đưa vào Danh sách phát.'], 'Hiện chỉ hỗ trợ link YouTube.'],
    ['DASHBOARD', '📄 Tạo Bí Tịch từ file Word, TXT', ['Tàng Kinh Các → + TẠO BÍ TỊCH MỚI.', 'Bấm TẢI NGỌC GIẢN (.TXT, .DOCX), chọn file trong máy.', 'Chờ app đọc, rồi rà lại từng câu và đáp án.', 'Đặt Tên Bí Tịch, bấm LƯU TRỮ VÀ CHÉP MÃ.'], 'Chưa có API Key thì câu nhiều đáp án không tự tách được. Có file PDF: chụp ảnh trang đề để quét, hoặc dùng Tu Luyện Chi Lộ → Từ Giáo Trình.'],
    ['DASHBOARD', '📷 Tạo Bí Tịch từ ảnh đề hoặc tự gõ', ['Bấm + TẠO BÍ TỊCH MỚI.', 'Ảnh: bấm QUÉT ẢNH ĐỀ THI (AI), chọn ảnh rõ nét. Tự gõ: viết “Câu 1: …”, “A. …”, “B. …”, “Đáp án: A”.', 'Công thức Toán, Lý: dùng Bàn Phím Ký Hiệu.', 'Rà lại, đặt tên, bấm LƯU TRỮ VÀ CHÉP MÃ.']],
    ['EXAM_PATH', '🗺️ Tạo Đạo Lộ học tập', ['Mở Tu Luyện Chi Lộ, tab ĐẠO ĐỒ.', 'Chọn nguồn: Từ Bí Tịch Có Sẵn (chọn bộ đề); Từ Giáo Trình (tải PDF, TXT, MD, DOCX hoặc dán nội dung); hoặc Theo Môn Học (chọn môn, cần API Key).', 'Kéo chọn số ngày: từ 3 đến 30, giáo trình thì được nhiều hơn.', 'Chọn độ khó: 🌱 Nhập Môn (6 câu/ngày), ⚔️ Tu Luyện (10 câu/ngày) hoặc 🔥 Khổ Luyện.', 'Bấm ⚡ KHAI MỞ ĐẠO LỘ. Sách dày có thể mất 5–15 phút.', 'Mỗi ngày mở Ải của hôm đó và làm. Bấm 💾 Lưu để cất vào Kho Đạo Lộ.']],
    ['COMMUNITY', '📤 Đăng đề lên Cộng Đồng', ['Ở Tàng Kinh Các, bấm 📤 trên bộ đề để chép mã.', 'Mở Cộng Đồng → tab Đăng mã.', 'Dán mã 8 ký tự, bấm KIỂM TRA.', 'Điền tiêu đề, mô tả (tuỳ chọn), bấm ĐĂNG LÊN CỘNG ĐỒNG.'], 'Trong ảnh, nút 📤 ở bước 1–2 bị vẽ nhầm chỗ: nút này nằm ở Tàng Kinh Các, không có trên thẻ ở Cộng Đồng.', 'icons/guide-share.webp'],
    ['DASHBOARD', '🖼️ Ảnh chỉ dẫn Tàng Kinh Các', ['Xem 6 vị trí được đánh số trong ảnh. Bấm vào ảnh để phóng to.'], null, 'icons/guide-library.webp'],
    ['SUPHU', '🤖 Học từ vựng với Sư Phụ AI', ['Cần có thẻ từ trước: tra từ khi xem video, hoặc tải file từ vựng ở Học Qua Video.', 'Bấm HỌC (1) để học, ÔN TẬP (2) để ôn thẻ đến hạn.', 'Chọn chế độ gõ và chiều gõ (3).']],
    ['GAMES', '🎮 Khu Game', ['Fox Runner (1): bấm CHƠI (4).', 'Lật Thẻ (2): cần có đủ flashcard.', 'Thẻ Vô Cực (3): làm nhiệm vụ lấy XP, lên cấp rồi NHẬN QUÀ.']],
    [null, '🌳 Trồng Thần Mộc', ['Vào Thần Mộc, bấm NHẬN HẠT GIỐNG (1).', 'Học để có điểm, rồi TƯỚI NƯỚC, TIẾN HÓA, THU HOẠCH.']],
    ['LEADERBOARD', '🏆 Xem Phong Thần Bảng', ['Chọn loại bảng như Danh Vọng (1), Thế Lực (2).', 'Muốn tìm người: nhập ID rồi bấm TRA CỨU (3).'], 'Cần ít nhất 3 bài trong mùa để lên bảng.'],
    ['GUILD', '🏯 Lập hoặc vào Tông Môn', ['Lập mới: đặt tên (1), bấm KHAI SƠN (2), tốn 500 💎.', 'Vào nhóm có sẵn: nhập mã (3) hoặc chọn trong danh sách (4).']],
    ['SHOP', '🛍️ Mua đồ ở Cửa Hàng', ['Bấm Mua (1) ở món muốn lấy.', 'Bùa hỗ trợ ở Trân Bảo (2), âm thanh (3) có nút Nghe thử.']],
    ['PERSONALIZE', '🎛️ Cá nhân hóa', ['Thông báo (1), giao diện và màu (2).', 'Mục tiêu học (3), âm thanh và hiệu ứng (4).']],
    ['PROFILE', '👤 Sửa Hồ Sơ', ['Đổi ảnh (1).', 'Nhập API Key (2).', 'Đổi mật mã (3).']],
];

const SHOT = { '🔑': 'key', '📹': 'video', '📄': 'library', '📷': 'library', '🗺️': 'path', '📤': 'community', '🤖': 'suphu', '🎮': 'games', '🌳': 'tree', '🏆': 'rank', '🏯': 'guild', '🛍️': 'shop', '🎛️': 'perso', '👤': 'profile' };

const Steps = ({ list, cls = '' }) => <ol className={'list-decimal pl-5 space-y-2 text-sm text-zinc-200 ' + cls}>{list.map((s) => <li key={s}>{s}</li>)}</ol>;

// Xem ảnh phóng to ngay trong app: đóng bằng ✕, chạm nền đen hoặc phím Esc. Chạm vào ảnh để phóng thêm.
function ImageViewer({ src, onClose }) {
    const [big, setBig] = React.useState(false);
    React.useEffect(() => {
        const esc = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', esc);
        return () => window.removeEventListener('keydown', esc);
    }, [onClose]);
    return ReactDOM.createPortal(
        <div role="dialog" aria-modal="true" onClick={onClose} className="fixed inset-0 overflow-auto" style={{ zIndex: 100000, background: '#000' }}>
            <div className="min-h-full flex p-2">
                <img src={src} alt="Ảnh hướng dẫn phóng to" onClick={(e) => { e.stopPropagation(); setBig(!big); }} className="m-auto h-auto" style={{ width: big ? '220%' : '100%', maxWidth: big ? 'none' : '1280px' }} />
            </div>
            <button type="button" aria-label="Đóng ảnh" onClick={onClose} className="fixed bg-red-600 text-white font-black text-xl rounded-full w-12 h-12" style={{ top: 'calc(env(safe-area-inset-top, 0px) + 12px)', right: '12px' }}>✕</button>
        </div>, document.body);
}

export function GuideScreen({ go }) {
    const [zoom, setZoom] = useState(null);
    const [phone, setPhone] = useState(() => window.innerWidth < 768);
    return (
        <div className="w-full max-w-none p-4 lg:px-8 space-y-3 overflow-y-auto">
            <h2 className="text-xl font-black text-yellow-400">📖 Hướng dẫn sử dụng</h2>
            <div className="grid grid-cols-2 gap-2 max-w-md">
                {[[true, '📱 Điện thoại'], [false, '💻 Laptop']].map(([v, label]) => (
                    <button key={label} aria-pressed={phone === v} onClick={() => setPhone(v)} className={'min-h-[44px] border font-black text-sm ' + (phone === v ? 'bg-red-600 text-white border-red-600' : 'border-zinc-700 text-zinc-300')}>{label}</button>
                ))}
            </div>
            <section className="border-2 border-yellow-500 bg-zinc-900 p-4 space-y-3">
                <h3 className="font-black text-white">Nhận mã và làm bài trong 4 bước</h3>
                <Steps cls="lg:grid lg:grid-cols-4 lg:gap-8 lg:space-y-0" list={[phone ? 'Ở trang chủ (đang ở mục khác thì bấm ← Bí Cảnh), bấm CỘNG ĐỒNG.' : 'Bấm 🌐 Cộng Đồng ở menu bên trái.', 'Tìm bộ đề, bấm DÙNG MÃ. App tự về Tàng Kinh Các và điền sẵn mã.', 'Bấm THU cạnh ô mã.', 'Tìm bộ đề vừa nhận, bấm VÀO ẢI.']} />
            </section>
            <h3 className="font-black text-white pt-2">Cách làm chi tiết</h3>
            <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3 lg:grid-flow-row-dense items-start">
                {HOW.map(([screen, title, steps, note, img]) => {
                    const key = SHOT[title.split(' ')[0]];
                    const shot = key && `icons/g/${key}-${phone ? 'm' : 'd'}.webp`;
                    return (
                        <details key={title} className="border border-zinc-700 bg-zinc-950 lg:open:col-span-full">
                            <summary className="cursor-pointer p-3 min-h-[44px] font-black text-zinc-100">{title}</summary>
                            <div className={'grid gap-4 items-start px-3 pb-3 ' + (shot || img ? 'lg:grid-cols-3' : '')}>
                                <div className="space-y-3">
                                    <Steps list={steps} />
                                    {note && <p className="text-sm text-yellow-300">Ghi chú: {note}</p>}
                                    {title.startsWith('🔑') && <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="flex items-center justify-center border border-cyan-500 text-cyan-200 font-black text-xs px-4 min-h-[44px]">Mở Google AI Studio</a>}
                                    {screen && <button onClick={() => go(screen)} className="bg-red-600 text-white font-black text-xs px-4 min-h-[44px]">Mở mục này</button>}
                                </div>
                                {(shot || img) && <div className="space-y-3 lg:col-span-2 min-w-0">
                                    {shot && <button type="button" onClick={() => setZoom(shot)} className="block w-full"><img src={shot} alt={'Ảnh màn hình: ' + title} loading="lazy" className={'h-auto ' + (phone ? 'w-64 mx-auto' : 'w-full')} /></button>}
                                    {[].concat(img || []).map((src, n) => <button key={src} type="button" onClick={() => setZoom(src)} className="block w-full"><img src={src} alt={title + ' - ảnh ' + (n + 1)} loading="lazy" className="w-full h-auto" />{Array.isArray(img) && <span className="block text-xs text-zinc-400 py-1">Ảnh {n + 1} (bấm để phóng to)</span>}</button>)}
                                </div>}
                            </div>
                        </details>
                    );
                })}
            </div>
            <h3 className="font-black text-white pt-2">Tất cả các mục</h3>
            <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3 lg:grid-flow-row-dense items-start">
                {PARTS.map(([screen, title, onPhone, onLaptop, steps]) => (
                    <details key={title} className="border border-zinc-700 bg-zinc-950">
                        <summary className="cursor-pointer p-3 min-h-[44px] font-black text-zinc-100">{title}</summary>
                        <div className="px-3 pb-3 space-y-3">
                            <p className="text-sm text-yellow-300">Đường vào: {phone ? onPhone : onLaptop || 'menu bên trái'}</p>
                            <Steps list={steps} />
                            {screen && <button onClick={() => go(screen)} className="bg-red-600 text-white font-black text-xs px-4 min-h-[44px]">Mở mục này</button>}
                        </div>
                    </details>
                ))}
            </div>
            {zoom && <ImageViewer src={zoom} onClose={() => setZoom(null)} />}
        </div>
    );
}
