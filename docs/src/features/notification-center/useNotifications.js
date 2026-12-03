import { firestore } from '../../config/firebase.js';

const { useState, useEffect, useRef, useCallback } = React;
const PAGE = 30;
const col = (uid) => firestore.collection('users').doc(uid).collection('notifications');
const toItem = (d) => ({ id: d.id, ...d.data(), _ts: (d.data().createdAt && d.data().createdAt.toMillis) ? d.data().createdAt.toMillis() : 0 });

/** Trung tâm thông báo: 30 mới nhất theo thời gian thực + "tải thêm"; số chưa đọc đếm riêng (tối đa 100 -> hiện 99+). */
export function useNotifications({ core }) {
    const uid = core.user && core.user.uid;
    const [live, setLive] = useState([]); const [older, setOlder] = useState([]); const [unread, setUnread] = useState(0);
    const [more, setMore] = useState(false); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
    const cursor = useRef(null);
    useEffect(() => {
        setLive([]); setOlder([]); setUnread(0); setError(''); setLoading(true); cursor.current = null; if (!uid) return undefined;
        const onErr = (e) => { setLoading(false); setError(e && e.code === 'permission-denied' ? 'rules' : 'error'); };
        const u1 = col(uid).orderBy('createdAt', 'desc').limit(PAGE).onSnapshot((snap) => {
            setLive(snap.docs.map(toItem)); cursor.current = snap.docs[snap.docs.length - 1] || null; setMore(snap.docs.length === PAGE); setLoading(false); setError('');
        }, onErr);
        const u2 = col(uid).where('read', '==', false).limit(100).onSnapshot((snap) => setUnread(snap.size), () => {});
        return () => { u1(); u2(); };
    }, [uid]);
    const items = (() => { const seen = new Set(live.map(n => n.id)); return [...live, ...older.filter(n => !seen.has(n.id))]; })();
    const loadMore = useCallback(async () => {
        const last = older.length ? older[older.length - 1] : null; let start = cursor.current;
        if (last) start = await col(uid).doc(last.id).get(); if (!start) return;
        const snap = await col(uid).orderBy('createdAt', 'desc').startAfter(start).limit(PAGE).get();
        setOlder(o => [...o, ...snap.docs.map(toItem)]); setMore(snap.docs.length === PAGE);
    }, [uid, older]);
    const markRead = async (id, read = true) => { try { await col(uid).doc(id).update({ read }); setOlder(o => o.map(n => n.id === id ? { ...n, read } : n)); } catch (e) {} };
    const remove = async (id) => { try { await col(uid).doc(id).delete(); setOlder(o => o.filter(n => n.id !== id)); } catch (e) {} };
    const markAllRead = async () => {
        try { const snap = await col(uid).where('read', '==', false).limit(450).get(); if (snap.empty) return; const b = firestore.batch(); snap.forEach(d => b.update(d.ref, { read: true })); await b.commit(); setOlder(o => o.map(n => ({ ...n, read: true }))); } catch (e) {}
    };
    return { items, unread, more, loading, error, loadMore, markRead, markAllRead, remove };
}
