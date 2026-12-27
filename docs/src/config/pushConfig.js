// Web Push (FCM): VAPID PUBLIC key của dự án (Firebase Console → Project settings → Cloud Messaging → Web Push certificates).
// Đây là khoá CÔNG KHAI (an toàn để nằm trong mã nguồn phía client). KHÔNG bao giờ đặt khoá riêng tư / service account ở đây.
// Muốn đổi khoá mà không sửa mã: đặt window.TKBC_VAPID_KEY = '...' trong js/firebase-config.js.
export const VAPID_KEY = (typeof window !== 'undefined' && window.TKBC_VAPID_KEY) || 'BLSDIPEX149PGv_kHfzHO8ziN6zI7Sv0CIw-9z9zXCnRpyT0ha7BEv8cBWV0m2CpIs30l2GePh1L7H9PSthI2uA';
