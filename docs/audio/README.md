# audio/ — âm thanh mặc định

Toàn bộ tệp ở đây do [`tools/gen-audio.py`](../tools/gen-audio.py) sinh bằng tổng hợp số (sóng sin, nhiễu, Karplus-Strong), không dùng mẫu hay nhạc có sẵn. Chạy lại script để tạo lại; sửa script để đổi âm. Bản quyền: xem [`LICENSE`](../LICENSE) (All Rights Reserved).

| Tệp | Khoá trong `src/lib/audio.js` | Dùng khi |
|---|---|---|
| `sfx/click.mp3`, `hint.mp3` | `CLICK`, `HINT` | Bấm nút, gợi ý |
| `sfx/correct.mp3`, `wrong.mp3` | `CORRECT`, `WRONG` | Trả lời đúng/sai |
| `sfx/success.mp3`, `fail.mp3` | `SUCCESS`, `FAIL` | Hoàn thành/thất bại |
| `sfx/gacha.mp3`, `combo.mp3`, `victory.mp3` | `GACHA`, `COMBO`, `VICTORY` | Quay thưởng, chuỗi đúng, chiến thắng lớn |
| `sfx/error.mp3` | `ERROR` | Lỗi thao tác |
| `sfx/reward.mp3`, `levelup.mp3`, `fanfare.mp3` | `REWARD`, `LEVELUP`, `FANFARE` | Nhận thưởng, lên cấp, kèn mừng |
| `sfx/ding.mp3`, `magic.mp3`, `buy.mp3`, `quest_done.mp3` | `DING`, `MAGIC`, `BUY`, `QUEST_DONE` | Báo nhẹ, hiệu ứng phép, mua đồ, xong nhiệm vụ |
| `sfx/coin.mp3`, `rankup.mp3`, `medal.mp3`, `perfect.mp3` | `COIN`, `RANKUP`, `MEDAL`, `PERFECT` | Nhận xu, lên hạng, huy hiệu, quiz đúng 100% |
| `sfx/pass_claim.mp3`, `gate_open.mp3`, `streak.mp3`, `stageup.mp3` | `PASS_CLAIM`, `GATE_OPEN`, `STREAK`, `STAGEUP` | Nhận quà Thẻ Vô Cực, mở ải ôn bài, chuỗi ngày học, qua chặng |

Nếu tệp không tải/phát được, app tự sinh âm tương ứng bằng WebAudio. Âm giao diện (chạm, gõ phím, chuyển tab…) vẫn hoàn toàn bằng WebAudio, không có tệp.


> Đợt 31: **đã bỏ nhạc nền** (thư mục `bgm/` xoá). `sfx/` nay có 25 tệp stereo 96 kbps (17 cũ làm lại giọng chuông FM + hồi âm, thêm 8 mới: `coin`, `rankup`, `medal`, `perfect`, `pass_claim`, `gate_open`, `streak`, `stageup`). Sinh lại bằng `python3 tools/gen-audio.py`.
