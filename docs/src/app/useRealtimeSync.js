import { auth, firestore } from '../config/firebase.js';
import { makeLazyListener, needsAllUsers } from '../lib/lazyListener.js';
import { markSelfAdmin } from '../config/verified.js';
import { ensureMirror } from '../lib/libraryMirror.js';
import { checkIsAdmin, maskGuilds, maskUser, subscribeHidden } from '../lib/moderation.js';
import { slimOther } from '../lib/slimUser.js';
import { generateGameId } from '../lib/userData.js';
import { claimGeminiKeys } from '../lib/accountKeys.js';
import { GeminiPool } from '../lib/gemini.js';
import { safeSetItem } from '../lib/storage.js';
import { isExamPathWindowOpen } from '../lib/progress.js';
import { AUTH_TIMEOUT, withTimeout } from '../features/auth/authFlow.js';
import { tend, tlog, tstart } from '../lib/devTiming.js';
import { tickSeason, tickGuildSeason, claimSeason } from '../lib/seasonDirect.js';

const { useEffect, useRef } = React;

export function useRealtimeSync({ core, leaderboard, gemini, exampath, namePrompt = false }) {
    const { appState, authUid, friendsSubRef, guildMetaRef, hiddenSetRef, latestAllGuilds, latestUser, loadStage, rawGuildsRef, rawUsersRef, requestsSubRef, seasonMetaRef, setAllGuilds, setAllUsers, setUsersLive, wantRanking, setWantRanking, setAppState, setAuthUid, setIsAdmin, setLoadStage, setUser } = core;
    const { setGuildTimeLeftStr, setTimeLeftStr, setSeasonRewardModal } = leaderboard;
    const { setGeminiKey2, setVideoApiKey } = gemini;
    const { examPathDailyMetaRef, setExamPathTimeLeftStr, setExamPathWindowOpen, setX2BoostTimeLeftStr } = exampath;
    // Danh sách mọi người chỉ tải khi màn đang mở thật sự cần (trước đây tải ngay khi vào app, kể cả chỉ để làm bài).
    const needUsers = needsAllUsers({ appState, examPathTab: exampath.examPathTab, namePrompt, ranking: wantRanking });
    const needUsersRef = useRef(needUsers); needUsersRef.current = needUsers;
    const usersCtlRef = useRef(null);
    useEffect(() => { setWantRanking(false); }, [appState]); // bấm "Xem Top 5" chỉ có hiệu lực ở màn đang đứng
    useEffect(() => {
        let isMounted = true; const startTime = Date.now();
        const transitionTo = (state) => {
            const elapsed = Date.now() - startTime; const remaining = Math.max(0, 300 - elapsed);
            setTimeout(() => { if (isMounted) setAppState(state); }, remaining);
        };

        const loadingFallback = setTimeout(() => { if (isMounted) transitionTo('LOGIN'); }, 12000);
        // Mỗi lần đổi tài khoản phải HỦY listener hồ sơ cũ (trước đây không hủy -> đăng ký trùng, rò listener, có thể ghi đè state bằng dữ liệu tài khoản cũ).
        let unsubUserDoc = null; let unsubPriv = null; let profileWatchdog = null; let activeUid = null;
        const stopUserListeners = () => { [unsubUserDoc, unsubPriv].forEach(u => { try { u && u(); } catch (e) {} }); unsubUserDoc = null; unsubPriv = null; clearTimeout(profileWatchdog); profileWatchdog = null; };
        tstart('app:authState');

        const unsubscribeAuth = auth.onAuthStateChanged(async (fbUser) => {
            clearTimeout(loadingFallback);
            if (!isMounted) return;
            tend('app:authState', fbUser ? 'đã đăng nhập' : 'chưa đăng nhập');
            stopUserListeners(); activeUid = fbUser ? fbUser.uid : null;
            setLoadStage(1); // Firebase Auth đã trả lời (có/không có phiên đăng nhập)
            setAuthUid(fbUser ? fbUser.uid : null);
            if (fbUser) {
                // API Key nhớ trên trình duyệt thuộc về người đã nhập nó: tài khoản khác đăng nhập thì xoá, không cho dùng ké.
                if (claimGeminiKeys(fbUser.uid)) { GeminiPool.setSecondary(''); setVideoApiKey(''); setGeminiKey2(''); }
                const userRef = firestore.collection('users').doc(fbUser.uid);
                // SỬA LỖI TREO: tài khoản đăng nhập lần đầu (VD: Google) chưa có hồ sơ trên Firestore
                // thì onSnapshot bên dưới không bao giờ nhận doc.exists=true -> kẹt mãi ở màn Loading.
                // Nên kiểm tra và tự tạo hồ sơ mặc định trước khi lắng nghe.
                // SỬA LỖI "VÔ DANH": trước đây nếu đọc hồ sơ lỗi tạm thời (mạng/Rules/token chưa sẵn sàng) thì code
                // rơi vào nhánh else và dùng set({lastActive}, {merge:true}) -> TẠO RA hồ sơ rỗng chỉ có lastActive
                // (không có name/spirit/photo) => màn hình hiện "VÔ DANH", 0 tài nguyên, ảnh lỗi.
                // Nay: đọc lỗi thì thử lại, vẫn lỗi thì KHÔNG ghi gì; chỉ cập nhật lastActive bằng update()
                // (không thể tạo hồ sơ rỗng); và chờ một nhịp trước khi tạo hồ sơ mặc định để không đè lên
                // luồng "Lập tài khoản" đang ghi hồ sơ thật.
                const slugLocal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
                const makeDefaultProfile = () => ({
                    name: (() => { const b = slugLocal(fbUser.displayName) || slugLocal((fbUser.email || '').split('@')[0]); return b ? b.slice(0, 14) + String(fbUser.uid || '').replace(/[^a-z0-9]/gi, '').slice(0, 4).toLowerCase() : generateGameId(); })(),
                    spirit: 500, fame: 100, seasonScore: 0, streakCount: 0, lastPlayedDate: '',
                    library: [], videoNotes: [], inventory: [], friends: [], requests: [], guild: null,
                    photo: fbUser.photoURL || `https://api.dicebear.com/7.x/adventurer-neutral/svg?seed=${fbUser.uid}`,
                    rank: 'refining', bio: 'Kẻ vô danh, chưa lưu lại di ngôn.'
                });
                // Việc này CHẠY NGẦM (không chặn việc vào app): app vào giao diện ngay khi onSnapshot bên dưới nhận được hồ sơ.
                (async () => {
                    let snap = null; tstart('profile:firstRead');
                    for (let i = 0; i < 3 && !snap; i++) {
                        try { snap = await withTimeout(userRef.get(), AUTH_TIMEOUT.profileRead, 'profile/timeout'); } catch (e) { if (!isMounted || activeUid !== fbUser.uid) return; await new Promise(r => setTimeout(r, 700)); }
                    }
                    tend('profile:firstRead', snap ? (snap.exists ? 'có hồ sơ' : 'chưa có hồ sơ') : 'KHÔNG đọc được');
                    if (!snap || !isMounted || activeUid !== fbUser.uid) return; // không rõ trạng thái -> tuyệt đối không ghi
                    if (!snap.exists) {
                        // Chỉ tài khoản Email/Mật khẩu mới cần nhường luồng "Lập tài khoản" tự ghi hồ sơ thật; tài khoản mạng xã hội tạo ngay (đỡ chờ 1,5 giây).
                        const viaPassword = (fbUser.providerData || []).some(p => p && p.providerId === 'password');
                        if (viaPassword) await new Promise(r => setTimeout(r, 1500));
                        const again = await withTimeout(userRef.get(), AUTH_TIMEOUT.profileRead, 'profile/timeout').catch(() => null);
                        if (again && !again.exists) {
                            await userRef.set({ ...makeDefaultProfile(), gameId: generateGameId(), lastActive: Date.now() }, { merge: true }).catch(() => {});
                        }
                    } else {
                        userRef.update({ lastActive: Date.now() }).catch(() => {});
                    }
                })();
                // 🔑 ĐỒNG BỘ GEMINI API KEY QUA MỌI THIẾT BỊ (theo tài khoản, không theo trình duyệt):
                // Lưu ý QUAN TRỌNG: Key này được đọc từ 1 subcollection RIÊNG "private/settings",
                // KHÔNG lưu trực tiếp vào doc users/{uid} - vì doc đó bị firestore.collection('users')
                // .onSnapshot(...) bên dưới gửi TOÀN BỘ field tới MỌI người chơi khác (để hiển thị Thiên
                // Bảng). Nếu lưu Key ở đó, mọi người chơi khác sẽ vô tình nhận được API Key của Ngài.
                // -> Bắt buộc phải giữ Key trong subcollection riêng này, không được gộp lên doc chính.
                unsubPriv = userRef.collection('private').doc('settings').onSnapshot(privDoc => {
                    if (isMounted && activeUid === fbUser.uid && privDoc.exists) {
                        const pData = privDoc.data();
                        if (typeof pData.geminiApiKey === 'string') { setVideoApiKey(pData.geminiApiKey); safeSetItem('geminiApiKey', pData.geminiApiKey); } // chuỗi rỗng = đã xoá Key ở máy khác
                        if (typeof pData.geminiApiKey2 === 'string') { setGeminiKey2(pData.geminiApiKey2); }
                    }
                }, (err) => {
                    // Chưa cấu hình Firestore Rules cho subcollection "private" (hoặc mạng lỗi) ->
                    // im lặng bỏ qua, KHÔNG hiện banner lỗi đỏ. App vẫn chạy bình thường, chỉ là
                    // Key sẽ không đồng bộ qua thiết bị khác được (vẫn dùng bản lưu trong localStorage).
                    console.warn('Không đọc được Gemini Key riêng theo tài khoản (cần thêm Firestore Rules cho users/{uid}/private):', err.code || err.message);
                });
                let isFirstLoad = true; let stubHealed = false; tstart('profile:firstSnapshot');
                // Nếu hồ sơ không về trong thời hạn (mạng chặn kênh realtime...): thử đọc bản lưu cục bộ để vẫn vào được app; không có thì để màn Loading hiện nút Thử lại/Đăng xuất.
                profileWatchdog = setTimeout(async () => {
                    if (!isMounted || !isFirstLoad || activeUid !== fbUser.uid) return;
                    console.warn('[TKBC] Hồ sơ chưa về sau ' + (AUTH_TIMEOUT.profileWatchdog / 1000) + 's, thử bản lưu cục bộ…');
                    try {
                        const c = await userRef.get({ source: 'cache' });
                        if (c && c.exists && isMounted && isFirstLoad && activeUid === fbUser.uid) { isFirstLoad = false; tend('profile:firstSnapshot', 'từ cache (watchdog)'); setUser({ ...c.data(), uid: fbUser.uid }); setLoadStage(2); transitionTo('DASHBOARD'); }
                    } catch (e) { /* không có cache: giữ màn Loading với nút Thử lại */ }
                }, AUTH_TIMEOUT.profileWatchdog);
                unsubUserDoc = userRef.onSnapshot(doc => {
                    if (doc.exists && isMounted && activeUid === fbUser.uid) {
                        let data = doc.data();
                        if (!data.gameId) { const newGameId = generateGameId(); userRef.update({ gameId: newGameId }); data.gameId = newGameId; }
                        // Bạn bè + lời mời: nguồn chính là subcollection friends/friendRequests/guildInvites (xem listener bên dưới); mảng cũ trong hồ sơ chỉ còn để hiển thị bạn cũ trước khi di trú.
                        data.friends = Array.from(new Set([...(Array.isArray(data.friends) ? data.friends : []), ...friendsSubRef.current]));
                        data.requests = [...requestsSubRef.current.friend, ...requestsSubRef.current.guild];
                        // TỰ CHỮA hồ sơ rỗng (chỉ có lastActive/gameId...) do lỗi cũ: bổ sung các trường mặc định còn thiếu.
                        if (!data.name && !stubHealed) {
                            stubHealed = true;
                            const fill = makeDefaultProfile();
                            userRef.set(fill, { merge: true }).catch(() => {});
                            data = { ...fill, ...data };
                        }
                        setUser({ ...data, uid: fbUser.uid });
                        if (isFirstLoad) { isFirstLoad = false; clearTimeout(profileWatchdog); tend('profile:firstSnapshot', doc.metadata && doc.metadata.fromCache ? '(từ cache)' : '(từ máy chủ)'); setLoadStage(2); tlog('view:transition', '-> DASHBOARD'); transitionTo('DASHBOARD'); }
                    }
                }, (err) => { console.warn('[TKBC] Listener hồ sơ lỗi:', (err && (err.code || err.message)) || err); });
            } else { setUser(null); setLoadStage(0); transitionTo('LOGIN'); }
        });

        return () => { isMounted = false; unsubscribeAuth(); stopUserListeners(); clearTimeout(loadingFallback); };
    }, []);
    // 🔐 CÁC LISTENER DỮ LIỆU CHUNG (users, guilds, meta/season, meta/guildSeason) CHỈ ĐƯỢC PHÉP
    // GỌI SAU KHI "authUid" ĐÃ CÓ GIÁ TRỊ (Firebase Auth xác nhận xong đăng nhập) - xem ghi chú
    // đầy đủ ở chỗ khai báo state "authUid". Gọi sớm hơn (như trước đây, ngay khi component vừa
    // mount) khiến Firestore Rules thấy request.auth = null và từ chối một cách NGẪU NHIÊN tuỳ
    // tốc độ khôi phục phiên đăng nhập của từng trình duyệt/thiết bị - đây chính là nguyên nhân
    // lỗi "Lỗi kết nối (Rules?)" chỉ xảy ra trên một số máy/trình duyệt chứ không phải tất cả.
    // Quyền quản trị: mỗi khi đăng nhập / đăng xuất / đổi tài khoản (authUid đổi) thì xoá quyền cũ về false ngay,
    // rồi checkIsAdmin(authUid) trong effect ngay bên dưới đọc admins/{uid} và chỉ bật true khi role === "admin".
    useEffect(() => { markSelfAdmin(authUid, false); setIsAdmin(false); }, [authUid]);
    // Tối ưu vào app: listener cả collection users/guilds (tải hồ sơ MỌI người, kèm thư viện Bí Tịch) chỉ bắt đầu SAU khi hồ sơ của chính mình đã về (loadStage >= 2),
    // để băng thông và Firestore ưu tiên đọc hồ sơ cá nhân trước -> vào giao diện chính nhanh hơn, dữ liệu chung nạp nền ngay sau đó.
    const profileReady = loadStage >= 2;
    // Tách thư viện Bí Tịch — bước 2: chép bản sao nếu thiếu/lệch (không xóa gì ở hồ sơ gốc)
    useEffect(() => {
        if (!authUid || !profileReady) return;
        const t = setTimeout(() => { const u = latestUser.current; if (u && u.uid === authUid) ensureMirror(firestore, firebase.firestore.FieldValue, authUid, u.library); }, 4000);
        return () => clearTimeout(t);
    }, [authUid, profileReady]);
    useEffect(() => {
        setUsersLive(false);
        if (!authUid || !profileReady) return;
        let isMounted = true; tlog('shared-listeners:start');

        const attachUsers = () => {
            let live = false, shown = false, flushTimer = 0, cacheTimer = 0;
            const publish = () => {
                clearTimeout(flushTimer); clearTimeout(cacheTimer); flushTimer = 0; cacheTimer = 0; shown = true;
                if (isMounted) setAllUsers(rawUsersRef.current.map(u => maskUser(u, hiddenSetRef.current)));
            };
            const off = firestore.collection('users').onSnapshot({ includeMetadataChanges: true },
                snap => { if (!isMounted) return; const usersList = []; snap.forEach(doc => usersList.push(slimOther({ ...doc.data(), uid: doc.id }, authUid))); rawUsersRef.current = usersList;   // cắt Bí Tịch/ghi chú/bản lưu Đạo Lộ của NGƯỜI KHÁC
                    const fromCache = !!(snap.metadata && snap.metadata.fromCache);
                    // Lần đầu: bản trong bộ nhớ đệm có thể chỉ có hồ sơ của chính mình -> đợi máy chủ; mất mạng thì 4s sau vẫn hiện bản đệm.
                    if (!live && !fromCache) { live = true; publish(); setUsersLive(true); }
                    else if (!shown) { if (!cacheTimer) cacheTimer = setTimeout(publish, 4000); }
                    // Gộp các đợt cập nhật dồn dập (mỗi người chơi đổi điểm là 1 đợt) thành 1 lần dựng lại UI mỗi 1,5s.
                    else if (!flushTimer) flushTimer = setTimeout(publish, 1500); },
                e => console.error("Lỗi lắng nghe collection 'users' (kiểm tra Firestore Rules):", e)
            );
            return () => { clearTimeout(flushTimer); clearTimeout(cacheTimer); off(); };
        };
        const attachGuilds = () => firestore.collection('guilds').onSnapshot(
            snap => { if (!isMounted) return; const guildsDict = {}; snap.forEach(doc => guildsDict[doc.id] = { ...doc.data(), id: doc.id }); rawGuildsRef.current = guildsDict; setAllGuilds(maskGuilds(guildsDict, hiddenSetRef.current)); },
            e => console.error("Lỗi lắng nghe collection 'guilds' (kiểm tra Firestore Rules):", e)
        );

        // TỐI ƯU TẢI: (1) hoãn 1,2s để hồ sơ cá nhân/giao diện chính vẽ xong trước; (2) tab ẩn >2 phút thì NGẮT hai listener lớn (hết đọc nền, tiết kiệm pin/dữ liệu),
        // quay lại thì nối lại — Firestore cache (persistence) chỉ tải phần thay đổi nếu còn trong 30 phút nên rất nhẹ.
        // (3) users chỉ nối khi có màn cần (needsAllUsers); không còn màn nào cần thì 2 phút sau tự ngắt.
        const users = makeLazyListener(attachUsers, { onDetach: () => { if (isMounted) setUsersLive(false); } });
        usersCtlRef.current = users;
        let unsubGuilds = null, hideTimer = 0;
        const attachShared = () => { if (!isMounted) return; users.want(needUsersRef.current); if (!unsubGuilds) unsubGuilds = attachGuilds(); };
        const detachShared = () => { users.stop(); if (unsubGuilds) { unsubGuilds(); unsubGuilds = null; } };
        const startTimer = setTimeout(attachShared, 1200);
        const onVis = () => { if (document.hidden) { clearTimeout(hideTimer); hideTimer = setTimeout(detachShared, 120000); } else { clearTimeout(hideTimer); attachShared(); } };
        document.addEventListener('visibilitychange', onVis);

        // Danh sách nội dung bị quản trị viên ẩn + kiểm tra quyền quản trị (admins/{uid})
        const unsubHidden = subscribeHidden((set) => { if (!isMounted) return; hiddenSetRef.current = set; setAllUsers(rawUsersRef.current.map(u => maskUser(u, set))); setAllGuilds(maskGuilds(rawGuildsRef.current, set)); });
        checkIsAdmin(authUid).then(v => { if (isMounted) { markSelfAdmin(authUid, !!v); setIsAdmin(!!v); } });

        const seasonDocRef = firestore.collection('meta').doc('season');
        const guildDocRef = firestore.collection('meta').doc('guildSeason');
        // 🗺️ ĐẠO HỮU BẢNG (Tu Luyện Chi Lộ): mốc reset riêng, LUÔN LÀ 4h00 SÁNG (giờ VN) kế tiếp
        // thay vì 1 khoảng thời gian cố định như 2 mùa giải trên, đúng yêu cầu "reset giải 4h-23h".
        const examPathDailyDocRef = firestore.collection('meta').doc('examPathDaily');

        // meta/season, meta/guildSeason, meta/examPathDaily do Cloud Functions (finalize*) tự khởi tạo/đẩy mốc; client chỉ ĐỌC (rules hardened cấm client ghi meta).

        // SỬA LỖI: trước đây lỗi bị nuốt im lặng (không có callback lỗi) nên khi Firestore Rules
        // chặn đọc collection 'meta', đồng hồ đếm ngược kẹt vĩnh viễn ở "Đang tính toán..." mà
        // không ai biết vì sao. Giờ báo lỗi rõ ràng ra console + hiển thị luôn trên UI.
        const unsubSeason = seasonDocRef.onSnapshot(
            doc => { if (doc.exists) seasonMetaRef.current = doc.data(); },
            e => { console.error("Lỗi lắng nghe meta/season (kiểm tra Firestore Rules):", e); setTimeLeftStr('Lỗi kết nối (Rules?)'); }
        );
        const unsubGuild = guildDocRef.onSnapshot(
            doc => { if (doc.exists) guildMetaRef.current = doc.data(); },
            e => { console.error("Lỗi lắng nghe meta/guildSeason (kiểm tra Firestore Rules):", e); setGuildTimeLeftStr('Lỗi kết nối (Rules?)'); }
        );
        const unsubExamPathDaily = examPathDailyDocRef.onSnapshot(
            doc => { if (doc.exists) examPathDailyMetaRef.current = doc.data(); },
            e => { console.error("Lỗi lắng nghe meta/examPathDaily (kiểm tra Firestore Rules):", e); setExamPathTimeLeftStr('Lỗi kết nối (Rules?)'); }
        );

        // Bạn bè / lời mời kết giao / lời mời Tông môn: subcollection của chính mình (mô hình của firestore.rules.hardened)
        const myRef = firestore.collection('users').doc(authUid);
        const pushInbox = () => setUser(prev => (prev && prev.uid === authUid) ? { ...prev, friends: Array.from(new Set([...(prev.friends || []), ...friendsSubRef.current])), requests: [...requestsSubRef.current.friend, ...requestsSubRef.current.guild] } : prev);
        const unsubFriends = myRef.collection('friends').onSnapshot(
            snap => { if (!isMounted) return; friendsSubRef.current = snap.docs.map(d => d.id); pushInbox(); },
            e => console.warn("Không đọc được users/{uid}/friends:", e && e.message)
        );
        const unsubFriendReqs = myRef.collection('friendRequests').onSnapshot(
            snap => { if (!isMounted) return; requestsSubRef.current.friend = snap.docs.map(d => ({ id: 'f:' + d.id, type: 'friend', fromUid: d.id, fromName: String((d.data() || {}).fromName || '') })); pushInbox(); },
            e => console.warn("Không đọc được users/{uid}/friendRequests:", e && e.message)
        );
        const unsubGuildInvites = myRef.collection('guildInvites').onSnapshot(
            snap => { if (!isMounted) return; requestsSubRef.current.guild = snap.docs.map(d => { const x = d.data() || {}; return { id: 'g:' + d.id, type: 'guild', fromUid: x.fromUid, fromName: String(x.fromName || ''), guildId: d.id, guildName: d.id }; }); pushInbox(); },
            e => console.warn("Không đọc được users/{uid}/guildInvites:", e && e.message)
        );

        return () => { isMounted = false; clearTimeout(startTimer); clearTimeout(hideTimer); document.removeEventListener('visibilitychange', onVis); detachShared(); unsubFriends(); unsubFriendReqs(); unsubGuildInvites(); unsubHidden(); unsubSeason(); unsubGuild(); unsubExamPathDaily(); };
    }, [authUid, profileReady]);
    // Phải đứng SAU effect trên (bộ điều khiển được tạo ở đó).
    useEffect(() => { if (usersCtlRef.current) usersCtlRef.current.want(needUsers); }, [needUsers]);
    useEffect(() => {
        // Chốt mùa GHI THẲNG Firestore (không cần Cloud Function): hết giờ thì client đầu tiên chốt; ai cũng tự nhận thưởng của mình.
        const lastTick = { season: 0, guild: 0 };
        let claimedFor = null;
        let seenReset = 0; // máy KHÁC chốt mùa khi app đang mở: phải nhận ngay, kẻo điểm mùa mới cộng dồn lên điểm cũ rồi bị xoá lúc nhận
        const doClaim = () => { const uid = latestUser.current && latestUser.current.uid; if (!uid) return; claimedFor = uid; claimSeason(firestore, firebase.firestore.FieldValue, uid).then(r => { if (r && (r.s || r.f)) setSeasonRewardModal({ rank: r.rank, s: r.s, f: r.f }); }); };
        const doTick = (kind) => { const t = Date.now(); if (t - lastTick[kind] < 20000) return; lastTick[kind] = t;
            (kind === 'guild' ? tickGuildSeason(firestore) : tickSeason(firestore).then(res => { setTimeout(doClaim, res === 'finalized' || res === 'raced' ? 1500 : 0); })).catch(() => {}); };
        doClaim();
        const timerInterval = setInterval(() => {
            const now = Date.now();
            const cUser = latestUser.current; if (cUser && cUser.uid && cUser.uid !== claimedFor) doClaim(); const cAllGuilds = latestAllGuilds.current;

            const seasonNextReset = seasonMetaRef.current.nextReset;
            if (seenReset && seasonNextReset > seenReset) setTimeout(doClaim, 1500);
            if (seasonNextReset) seenReset = seasonNextReset;
            if (seasonNextReset && now >= seasonNextReset) {
                doTick('season');
                setTimeLeftStr(prev => (String(prev).startsWith('Lỗi') ? prev : (now - seasonNextReset > 600000 ? 'Mùa đã hết hạn — đang tự chốt...' : 'Đang chốt mùa giải...')));
            } else if (seasonNextReset) {
                const diffMs = seasonNextReset - now;
                setTimeLeftStr(`${Math.floor(diffMs / 3600000)}h ${Math.floor((diffMs % 3600000) / 60000)}m ${Math.floor((diffMs % 60000) / 1000)}s`);
            }

            const guildNextReset = guildMetaRef.current.nextReset;
            if (guildNextReset && now >= guildNextReset) {
                doTick('guild');
                setGuildTimeLeftStr('Đang chốt mùa Tông môn...');
            } else if (guildNextReset) {
                const diffMsG = guildNextReset - now;
                setGuildTimeLeftStr(`${Math.floor(diffMsG / (24 * 3600000))}d ${Math.floor((diffMsG % (24 * 3600000)) / 3600000).toString().padStart(2, '0')}h ${Math.floor((diffMsG % 3600000) / 60000).toString().padStart(2, '0')}m ${Math.floor((diffMsG % 60000) / 1000).toString().padStart(2, '0')}s`);
            }

            // 🗺️ ĐẠO HỮU BẢNG (Tu Luyện Chi Lộ): giống hệt mô hình reset mùa giải/tông môn ở trên,
            // nhưng mốc reset LUÔN LÀ 4h00 sáng (giờ VN) kế tiếp thay vì 1 khoảng cố định. Top 3
            // (điểm = phút luyện thi tích luỹ trong khung 4h-23h hôm đó) nhận 1 danh hiệu Phong
            // Thái MIỄN PHÍ (không cộng Linh Thạch/Danh Vọng - đúng ý "thưởng NHỎ về phong thái").
            const examPathNextReset = examPathDailyMetaRef.current.nextReset;
            if (examPathNextReset && now >= examPathNextReset) {
                // Do Cloud Function finalizeExamPathDaily xử lý (danh hiệu + reset điểm ngày); client không ghi.
                
            } else if (examPathNextReset) {
                const diffMsE = examPathNextReset - now;
                setExamPathTimeLeftStr(`${Math.floor(diffMsE / 3600000)}h ${Math.floor((diffMsE % 3600000) / 60000)}m ${Math.floor((diffMsE % 60000) / 1000)}s`);
            }
            setExamPathWindowOpen(isExamPathWindowOpen(new Date(now)));

            // 🆕 BÙA NHÂN ĐÔI: đếm ngược hiệu lực còn lại (dùng latestUser.current qua ref nên luôn
            // đọc đúng dữ liệu mới nhất, không bị lỗi "đóng băng giá trị cũ" như closure state thường).
            const x2ExpiresAt = cUser && cUser.x2BoostExpiresAt;
            if (x2ExpiresAt && now < x2ExpiresAt) {
                const diffMsX = x2ExpiresAt - now;
                setX2BoostTimeLeftStr(`${Math.floor(diffMsX / 3600000)}h ${Math.floor((diffMsX % 3600000) / 60000).toString().padStart(2,'0')}m ${Math.floor((diffMsX % 60000) / 1000).toString().padStart(2,'0')}s`);
            } else {
                setX2BoostTimeLeftStr('');
            }
        }, 1000);
        return () => clearInterval(timerInterval);
    }, []);

    return {  };
}
