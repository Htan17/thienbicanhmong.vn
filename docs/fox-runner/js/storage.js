// Lớp lưu trữ cục bộ tương thích các khóa Fox Runner cũ.
// Dữ liệu game gắn với TÀI KHOẢN TKBC: host mở iframe kèm ?uid=<uid>, mọi khóa localStorage thành `khóa.<uid>`.
export const UID = (()=>{ try{ return (new URLSearchParams(location.search).get('uid')||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,64); }catch{ return ''; } })();
const K = (key) => UID ? key+'.'+UID : key;
export function readJSON(key, fallback) { try { const raw = localStorage.getItem(K(key)); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; } }
export function writeJSON(key, value) { try { localStorage.setItem(K(key), JSON.stringify(value)); return true; } catch { return false; } }
export function readNumber(key, fallback = 0) { try { const n = Number(localStorage.getItem(K(key))); return Number.isFinite(n) ? n : fallback; } catch { return fallback; } }
export function writeValue(key, value) { try { localStorage.setItem(K(key), String(value)); return true; } catch { return false; } }
