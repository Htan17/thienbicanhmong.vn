// Chép vào bộ nhớ tạm. Trình duyệt có thể từ chối (không phải https, chưa cấp quyền, trình duyệt trong app khác)
// -> khi đó hiện chính chuỗi cần chép để người dùng chép tay, không báo "đã chép" sai.
export async function copyText(text, okMessage) {
    try {
        await navigator.clipboard.writeText(String(text));
        if (okMessage) alert(okMessage);
        return true;
    } catch (e) {
        alert('Trình duyệt không cho tự chép. Hãy chép tay:\n' + text);
        return false;
    }
}
