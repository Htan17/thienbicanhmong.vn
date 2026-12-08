import { SRS } from '../lib/srs.js';
import { bindPassXp } from '../lib/passXp.js';
import { addPassXpAmount } from '../lib/studyPassDirect.js';
import { tickStreak, ONLINE_SECONDS_FOR_STREAK } from '../lib/streakTick.js';
import { streakTickPlan } from '../lib/streakPlan.js';
import { firestore } from '../config/firebase.js';
import { dataService, saveProgress } from '../lib/firebaseDataService.js';

const { useState, useEffect, useRef } = React;

export function useAppCore() {
    const [appState, setAppState] = useState('LOADING');
    const [user, setUser] = useState(null);
    // Đồng bộ lại hàng đợi ghi offline (firebaseDataService) khi có mạng / định kỳ
    useEffect(() => { if (user && user.uid) return dataService.attach(user.uid); }, [user && user.uid]);
    // CHUỖI ĐIỂM DANH tự lên: ở lại app đủ 5 phút (chỉ tính lúc tab đang hiện) HOẶC có học bài (nhận XP học) → ghi 1 lần/ngày
    const latestUserRef = React.useRef(null); latestUserRef.current = user;
    useEffect(() => {
        const uid = user && user.uid; if (!uid) return;
        const day = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
        const key = () => 'tkbc_online_' + uid + '_' + day();
        let busy = false, done = false;
        const tryTick = async () => { if (busy || done) return; const u = latestUserRef.current; if (!streakTickPlan(u)) { done = !!(u && u.lastPlayedDate === day()); return; } busy = true; try { await tickStreak(uid); done = true; } catch (e) { /* mạng/rules: lần sau thử lại */ } busy = false; };
        const onStudy = () => { tryTick(); };
        window.addEventListener('tkbc:pass-xp', onStudy);
        const iv = setInterval(() => { if (document.hidden) return; let n = 0; try { n = (parseInt(localStorage.getItem(key()) || '0', 10) || 0) + 10; localStorage.setItem(key(), String(n)); } catch (e) { n = ONLINE_SECONDS_FOR_STREAK; } if (n >= ONLINE_SECONDS_FOR_STREAK) tryTick(); }, 10000);
        return () => { clearInterval(iv); window.removeEventListener('tkbc:pass-xp', onStudy); };
    }, [user && user.uid]);
    useEffect(() => { if (user && user.uid) { try { bindPassXp(user.uid, addPassXpAmount); } catch (e) {} } }, [user && user.uid]); // Thẻ Vô Cực: nối mọi nguồn XP học tập
    useEffect(() => { if (user && user.uid) { try { SRS.init(user, firestore); } catch (e) { console.warn('SRS init', e); } } }, [user && user.uid, user && (user.videoNotes || []).length]);
    // 🔐 SỬA LỖI ĐỒNG HỒ BXH BÁO "Lỗi kết nối (Rules?)" TRÊN MỘT SỐ TRÌNH DUYỆT/WEBVIEW:
    // Khác với "user" (hồ sơ Firestore, tải xong SAU khi đăng nhập), "authUid" chỉ phản ánh
    // việc Firebase Auth ĐÃ xác nhận đăng nhập xong (fbUser tồn tại) hay chưa. Các listener đọc
    // dữ liệu chung (users, guilds, meta/season...) phải đợi cờ này rồi mới được gọi - nếu gọi
    // ngay lúc component vừa mount (trước khi Auth kịp xác thực xong), Firestore Rules sẽ thấy
    // request.auth = null và từ chối, dù người dùng RÕ RÀNG đã đăng nhập. Lỗi này xảy ra ngẫu
    // nhiên tuỳ trình duyệt/thiết bị vì tốc độ khôi phục phiên đăng nhập từ bộ nhớ (IndexedDB)
    // nhanh/chậm khác nhau - đặc biệt chậm trên Safari iOS, WebView trong app khác (Zalo/Messenger...),
    // hoặc phiên trình duyệt mới hoàn toàn trên Windows.
    const [authUid, setAuthUid] = useState(null);
    const [allUsers, setAllUsers] = useState([]);
    const [allGuilds, setAllGuilds] = useState({});
    const [viewingUser, setViewingUser] = useState(null);
    // KIỂM DUYỆT (Lộ trình #3): đối tượng đang báo cáo, cờ quản trị viên, bản gốc users/guilds để che/hiện lại khi quản trị viên ẩn/khôi phục
    const [reportTarget, setReportTarget] = useState(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const hiddenSetRef = useRef(new Set());
    const rawUsersRef = useRef([]);
    const friendsSubRef = useRef([]);
 const requestsSubRef = useRef({ friend: [], guild: [] }); // bạn bè / lời mời đọc từ subcollection (rules hardened)
    const rawGuildsRef = useRef({});
    const [guildTab, setGuildTab] = useState('INFO');
    const [loadStage, setLoadStage] = useState(0); // bước tải THẬT: 0 khởi động, 1 đã xác thực, 2 đã có hồ sơ (xem LoadingScreen)
    const [showMenuPanel, setShowMenuPanel] = useState(false); // ☰ menu gom Tông Môn/Cửa Hàng/Nhạc/Âm Thanh, tránh tràn hàng top bar
    const latestUser = useRef(user);
    const latestAllUsers = useRef(allUsers);
    const latestAllGuilds = useRef(allGuilds);
    const seasonMetaRef = useRef({ nextReset: null });
    const guildMetaRef = useRef({ nextReset: null });
    useEffect(() => { latestUser.current = user; }, [user]);
    useEffect(() => { latestAllUsers.current = allUsers; }, [allUsers]);
    useEffect(() => { latestAllGuilds.current = allGuilds; }, [allGuilds]);
    const syncUserData = async (newData) => { if (user && user.uid) await saveProgress(user.uid, newData).catch(()=>{}); };

    return { allGuilds, allUsers, appState, authUid, friendsSubRef, guildMetaRef, guildTab, hiddenSetRef, isAdmin, latestAllGuilds, latestAllUsers, latestUser, loadStage, rawGuildsRef, rawUsersRef, reportTarget, requestsSubRef, seasonMetaRef, setAllGuilds, setAllUsers, setAppState, setAuthUid, setGuildTab, setIsAdmin, setLoadStage, setReportTarget, setShowMenuPanel, setUser, setViewingUser, showMenuPanel, syncUserData, user, viewingUser };
}
