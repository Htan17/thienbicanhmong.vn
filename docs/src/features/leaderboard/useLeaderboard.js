import { rankBoard } from '../../lib/economyPlans.js';

import { isStaleSeason, latestSeasonKey } from '../../lib/seasonDirect.js';
import { firestore } from '../../config/firebase.js';

const { useState, useMemo, useEffect } = React;

export function useLeaderboard({ core }) {
    const { allGuilds, allUsers, user } = core;
    // Quản lý Modal nhận thưởng Mùa Giải
    const [seasonRewardModal, setSeasonRewardModal] = useState(null);
    const [leaderboardTab, setLeaderboardTab] = useState('ALL');
    const [timeLeftStr, setTimeLeftStr] = useState('Đang tính toán...');
    const [guildTimeLeftStr, setGuildTimeLeftStr] = useState('Đang tính toán...');
    // 🏆 BXH tổng theo Season Score, KHÔNG phụ thuộc tab đang chọn ở màn Thiên Bảng (sửa lỗi cũ:
    // bảng TOP 5 ở màn Kết Quả từng bị trống trơn nếu lần trước ngài xem tab DANH VỌNG/ĐẠO HỮU).
    // Dùng chung cho mọi màn "kết quả sau khi học": Vượt Ải, Ôn Tập Từ Vựng Video, Lưu Bài Video.
    const [seasonKey, setSeasonKey] = useState(0);
    useEffect(() => { if (user?.uid) latestSeasonKey(firestore).then(setSeasonKey).catch(() => {}); }, [user?.uid, leaderboardTab, seasonRewardModal]);
    const seasonUsers = useMemo(() => allUsers.map(u => isStaleSeason(u, seasonKey) ? { ...u, seasonScore: 0, seasonLessons: 0 } : u), [allUsers, seasonKey]);
    const topSeasonList = useMemo(() => rankBoard(seasonUsers, 'season', seasonUsers.length), [seasonUsers]);
    const leaderboardRenderList = useMemo(() => {
        let sortedList = rankBoard(seasonUsers, 'season', seasonUsers.length);
        if (leaderboardTab === 'FRIENDS' && user) { sortedList = sortedList.filter(p => user.friends?.includes(p.uid) || p.uid === user.uid); }
        else if (leaderboardTab === 'FAME') { sortedList = rankBoard(allUsers, 'fame', allUsers.length); }
        return sortedList;
    }, [allUsers, seasonUsers, leaderboardTab, user]);
    const guildLeaderboardRenderList = useMemo(() => {
        return Object.values(allGuilds).sort((a,b) => { if (b.level !== a.level) return b.level - a.level; return (b.exp || 0) - (a.exp || 0); });
    }, [allGuilds]);

    return { guildLeaderboardRenderList, guildTimeLeftStr, leaderboardRenderList, leaderboardTab, seasonRewardModal, setGuildTimeLeftStr, setLeaderboardTab, setSeasonRewardModal, setTimeLeftStr, timeLeftStr, topSeasonList };
}
