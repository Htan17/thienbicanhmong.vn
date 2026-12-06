// Lớp lưu trữ cục bộ tương thích các khóa Fox Runner cũ.
export function readJSON(key, fallback) { try { const raw = localStorage.getItem(key); return raw == null ? fallback : JSON.parse(raw); } catch { return fallback; } }
export function writeJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
export function readNumber(key, fallback = 0) { try { const n = Number(localStorage.getItem(key)); return Number.isFinite(n) ? n : fallback; } catch { return fallback; } }
export function writeValue(key, value) { try { localStorage.setItem(key, String(value)); return true; } catch { return false; } }
