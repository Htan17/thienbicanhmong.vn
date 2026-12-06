// Mã yêu cầu duy nhất cho giao dịch (khóa idempotent trong users/{uid}/ledger). Không phụ thuộc Firebase.
export const newRequestId = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2, 12));
