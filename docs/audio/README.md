# audio/ — âm thanh mặc định

Toàn bộ tệp ở đây do [`tools/gen-audio.py`](../tools/gen-audio.py) sinh bằng tổng hợp số (sóng sin, nhiễu, Karplus-Strong), không dùng mẫu hay nhạc có sẵn. Chạy lại script để tạo lại; sửa script để đổi âm. Bản quyền: xem [`LICENSE`](../LICENSE) (All Rights Reserved).

| Tệp | Khoá trong `src/lib/audio.js` | Dùng khi |
|---|---|---|
| `bgm/tien-am-co-phong.mp3` | `BGM` (bài 1, mặc định) | Nhạc nền cổ phong, ngũ cung Rê trưởng, 72 BPM |
| `bgm/tinh-tam.mp3` | `BGM_TRACKS` | Nhạc nền chậm, thưa, hợp học bài, 60 BPM |
| `bgm/hao-khi.mp3` | `BGM_TRACKS` | Nhạc nền nhanh có trống và mõ, 96 BPM |
| `bgm/son-thuy.mp3` | `BGM_TRACKS` | Nhạc nền rải nốt như nước chảy, 84 BPM |
| `sfx/click.mp3`, `hint.mp3` | `CLICK`, `HINT` | Bấm nút, gợi ý |
| `sfx/correct.mp3`, `wrong.mp3` | `CORRECT`, `WRONG` | Trả lời đúng/sai |
| `sfx/success.mp3`, `fail.mp3` | `SUCCESS`, `FAIL` | Hoàn thành/thất bại |
| `sfx/gacha.mp3`, `combo.mp3`, `victory.mp3` | `GACHA`, `COMBO`, `VICTORY` | Quay thưởng, chuỗi đúng, chiến thắng lớn |
| `sfx/error.mp3` | `ERROR` | Lỗi thao tác |
| `sfx/reward.mp3`, `levelup.mp3`, `fanfare.mp3` | `REWARD`, `LEVELUP`, `FANFARE` | Nhận thưởng, lên cấp, kèn mừng |
| `sfx/ding.mp3`, `magic.mp3`, `buy.mp3`, `quest_done.mp3` | `DING`, `MAGIC`, `BUY`, `QUEST_DONE` | Báo nhẹ, hiệu ứng phép, mua đồ, xong nhiệm vụ |

Nếu tệp không tải/phát được, app tự sinh âm tương ứng bằng WebAudio. Âm giao diện (chạm, gõ phím, chuyển tab…) vẫn hoàn toàn bằng WebAudio, không có tệp.
