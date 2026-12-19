# Thống kê âm thanh của app (SFX / BGM / UI)

Sinh tự động từ mã nguồn ngày 19/12/2026 (`src/lib/audio.js`, `src/features/personalization/soundCatalog.js`, `src/lib/audioPrefs.js`, `fox-runner/js/game.js`); không gồm audio bài khóa giáo trình / TTS. Mọi tệp trong `audio/` do `tools/gen-audio.py` tổng hợp, không lời, không dùng mẫu có sẵn. Hotlink Mixkit đã gỡ.

Kênh: `bgm` = nhạc nền · `sfx` = hiệu ứng trò chơi · `ui` = âm giao diện (tắt riêng bằng công tắc UI, chỉ hoạt động khi SFX bật). Với hiệu ứng, nếu tệp không tải/phát được thì app tự dùng bản WebAudio cùng khoá (nhạc nền không có bản dự phòng).

## 1. Nhạc nền (`src/lib/audio.js` → `AUDIO_URLS.BGM`, `BGM_TRACKS`; phát bởi `src/features/audio/useAudio.js`)

| Khoá / id | Tên | Kênh | Thời lượng | Định dạng | Đường dẫn cục bộ |
|---|---|---|---|---|---|
| `default` | Tiên Âm Mặc Định | bgm | 80 s | mp3 (lặp, tự chuyển bài) | `audio/bgm/tien-am-co-phong.mp3` |
| `tinh-tam` | Tĩnh Tâm | bgm | 80 s | mp3 (lặp, tự chuyển bài) | `audio/bgm/tinh-tam.mp3` |
| `hao-khi` | Hào Khí | bgm | 80 s | mp3 (lặp, tự chuyển bài) | `audio/bgm/hao-khi.mp3` |
| `son-thuy` | Sơn Thủy | bgm | 80 s | mp3 (lặp, tự chuyển bài) | `audio/bgm/son-thuy.mp3` |

Trong `useAudio.js`: nhạc nền chỉ tải bài đang phát; âm lượng hạ còn 20% khi xem video (`bgmVolumeFor` trong `audioPrefs.js`); cài đặt lưu ở `localStorage` khoá `tkbc_audio_v2` (mặc định bgm 0,25 / sfx 0,8).

## 2. Hiệu ứng và âm giao diện của app chính

Tổng 82 khoá trong bảng `P` (`window.__synthSfx`), khớp `SOUND_LABELS` (82 nhãn). **17 khoá có tệp mp3** (cột cuối), phần còn lại phát bằng WebAudio lúc chạy (không có tệp, nên không tải mạng, không cần giấy phép).

| Khoá | Nhãn (Cá nhân hóa) | Kênh | Thời lượng gợi ý | Định dạng | Đường dẫn cục bộ |
|---|---|---|---|---|---|
| `CLICK` | Bấm nút (cổ điển) | ui | 131 ms | mp3 | `audio/sfx/click.mp3` |
| `TAP` | Chạm nhẹ | ui | 35 ms | WebAudio | — |
| `TYPE` | Gõ phím | ui | 20 ms | WebAudio | — |
| `DING` | Ding nhẹ | sfx | 731 ms | mp3 | `audio/sfx/ding.mp3` |
| `SWOOSH` | Vút | ui | 180 ms | WebAudio | — |
| `COIN` | Xu rơi | sfx | 250 ms | WebAudio | — |
| `LEVELUP` | Lên cấp | sfx | 2011 ms | mp3 | `audio/sfx/levelup.mp3` |
| `HINT` | Gợi ý | sfx | 601 ms | mp3 | `audio/sfx/hint.mp3` |
| `CORRECT` | Trả lời đúng | sfx | 914 ms | mp3 | `audio/sfx/correct.mp3` |
| `WRONG` | Trả lời sai | sfx | 496 ms | mp3 | `audio/sfx/wrong.mp3` |
| `SUCCESS` | Thành công | sfx | 1437 ms | mp3 | `audio/sfx/success.mp3` |
| `FAIL` | Thất bại | sfx | 967 ms | mp3 | `audio/sfx/fail.mp3` |
| `GACHA` | Quay thưởng | sfx | 1228 ms | mp3 | `audio/sfx/gacha.mp3` |
| `VICTORY` | Chiến thắng lớn | sfx | 1933 ms | mp3 | `audio/sfx/victory.mp3` |
| `COMBO` | Combo | sfx | 679 ms | mp3 | `audio/sfx/combo.mp3` |
| `BUY` | Mua đồ | sfx | 705 ms | mp3 | `audio/sfx/buy.mp3` |
| `EQUIP` | Trang bị | sfx | 200 ms | WebAudio | — |
| `TAB` | Chuyển tab | ui | 110 ms | WebAudio | — |
| `OPEN` | Mở bảng / chọn tệp | ui | 220 ms | WebAudio | — |
| `CLOSE` | Đóng / quay lại | ui | 140 ms | WebAudio | — |
| `BUFF` | Kích hoạt buff | sfx | 620 ms | WebAudio | — |
| `REWARD` | Nhận thưởng | sfx | 1750 ms | mp3 | `audio/sfx/reward.mp3` |
| `RANKUP` | Thăng hạng | sfx | 870 ms | WebAudio | — |
| `ERROR` | Lỗi | sfx | 392 ms | mp3 | `audio/sfx/error.mp3` |
| `NOTIFY` | Thông báo | ui | 250 ms | WebAudio | — |
| `TOGGLE` | Bật / tắt công tắc | ui | 110 ms | WebAudio | — |
| `STREAK` | Chuỗi ngày học | sfx | 400 ms | WebAudio | — |
| `PRESS` | Nút chính | ui | 135 ms | WebAudio | — |
| `SELECT` | Chọn mục | ui | 120 ms | WebAudio | — |
| `SEND` | Gửi | ui | 200 ms | WebAudio | — |
| `POP` | Bong bóng | ui | 110 ms | WebAudio | — |
| `TICK` | Kéo thanh trượt | ui | 15 ms | WebAudio | — |
| `WARN` | Cảnh báo / xoá | ui | 190 ms | WebAudio | — |
| `DENY` | Từ chối | ui | 180 ms | WebAudio | — |
| `FLIP` | Lật thẻ | ui | 85 ms | WebAudio | — |
| `STAGEUP` | Qua ải | sfx | 380 ms | WebAudio | — |
| `FANFARE` | Kèn mừng | sfx | 2299 ms | mp3 | `audio/sfx/fanfare.mp3` |
| `COPIED` | Đã chép | ui | 140 ms | WebAudio | — |
| `MAGIC` | Phép thuật | sfx | 1123 ms | mp3 | `audio/sfx/magic.mp3` |
| `SPARKLE` | Lấp lánh | sfx | 220 ms | WebAudio | — |
| `POWERUP` | Tăng sức mạnh | sfx | 580 ms | WebAudio | — |
| `WORD` | Hiện từ | ui | 250 ms | WebAudio | — |
| `BLOOM` | Nở hoa | sfx | 400 ms | WebAudio | — |
| `PAGE` | Lật trang | ui | 130 ms | WebAudio | — |
| `WHOOSH` | Mở cửa sổ | ui | 230 ms | WebAudio | — |
| `ANALYZE` | Phân tích | sfx | 560 ms | WebAudio | — |
| `COMPLETE` | Hoàn thành | sfx | 1020 ms | WebAudio | — |
| `UNDO` | Hoàn tác | ui | 240 ms | WebAudio | — |
| `DELETE` | Xoá | ui | 250 ms | WebAudio | — |
| `BELL` | Chuông | sfx | 500 ms | WebAudio | — |
| `GONG` | Chiêng | sfx | 900 ms | WebAudio | — |
| `STAR` | Ngôi sao | sfx | 340 ms | WebAudio | — |
| `DRUM` | Trống | ui | 160 ms | WebAudio | — |
| `ZAP` | Tia điện | ui | 140 ms | WebAudio | — |
| `SHIMMER` | Ánh kim | sfx | 400 ms | WebAudio | — |
| `LOCK` | Khoá | ui | 120 ms | WebAudio | — |
| `UNLOCK` | Mở khoá | ui | 220 ms | WebAudio | — |
| `COMBO_HOT` | Combo x5 (nóng) | sfx | 420 ms | WebAudio | — |
| `COMBO_FIRE` | Combo x10 (bùng cháy) | sfx | 720 ms | WebAudio | — |
| `COMBO_BREAK` | Đứt combo | sfx | 360 ms | WebAudio | — |
| `XP_GAIN` | Nhận XP | sfx | 180 ms | WebAudio | — |
| `QUEST_DONE` | Hoàn thành nhiệm vụ | sfx | 1593 ms | mp3 | `audio/sfx/quest_done.mp3` |
| `MISSION_TICK` | Nhiệm vụ nhích tiến độ | sfx | 150 ms | WebAudio | — |
| `MEDAL` | Huy hiệu | sfx | 650 ms | WebAudio | — |
| `PERFECT` | Tuyệt đối (đúng hết) | sfx | 500 ms | WebAudio | — |
| `COUNTDOWN` | Đếm ngược | sfx | 60 ms | WebAudio | — |
| `TIMER_LOW` | Sắp hết giờ | sfx | 160 ms | WebAudio | — |
| `GO` | Bắt đầu! | sfx | 380 ms | WebAudio | — |
| `LIKE` | Thả tim | ui | 240 ms | WebAudio | — |
| `MAIL` | Thư mới | ui | 360 ms | WebAudio | — |
| `POST` | Đăng bài | sfx | 310 ms | WebAudio | — |
| `PASS_CLAIM` | Nhận quà Thẻ Vô Cực | sfx | 630 ms | WebAudio | — |
| `CHEST` | Mở rương | sfx | 680 ms | WebAudio | — |
| `GATE_OPEN` | Mở ải ôn bài | sfx | 600 ms | WebAudio | — |
| `BOSS` | Boss xuất hiện | sfx | 650 ms | WebAudio | — |
| `MATCH` | Ghép đúng cặp | sfx | 180 ms | WebAudio | — |
| `MISMATCH` | Ghép sai cặp | sfx | 200 ms | WebAudio | — |
| `REC_START` | Bắt đầu ghi âm | ui | 140 ms | WebAudio | — |
| `REC_STOP` | Dừng ghi âm | ui | 140 ms | WebAudio | — |
| `WELCOME` | Chào mừng | sfx | 600 ms | WebAudio | — |
| `SHIELD` | Khiên hộ thể | sfx | 320 ms | WebAudio | — |
| `HEAL` | Hồi phục | sfx | 440 ms | WebAudio | — |

Đợt 28 thêm 17 âm mới (hàng cuối bảng). Đã gắn vào sự kiện: `PASS_CLAIM` (nhận quà Thẻ Vô Cực), `LIKE`/`POST` (Cộng đồng), `MATCH`/`MISMATCH` (game ghép thẻ), `GATE_OPEN`/`GO` (ải ôn bài), `PERFECT` (quiz đúng 100%). Các âm còn lại (`COUNTDOWN`, `TIMER_LOW`, `MAIL`, `CHEST`, `BOSS`, `REC_START`, `REC_STOP`, `WELCOME`, `SHIELD`, `HEAL`) đã có trong bảng và Cá nhân hóa để nghe thử, chờ gắn khi có tính năng tương ứng.

Các khoá có tệp và cũng nằm trong bảng `P` dùng tệp trước, WebAudio làm dự phòng. Âm lượng tệp = `sfxVol` (mặc định 0,8).

## 3. fox-runner (`fox-runner/js/audio.js`, `fox-runner/js/game.js`)

`fox-runner/js/audio.js` chỉ tạo/khôi phục `AudioContext` (không có tệp, không URL ngoài). Toàn bộ âm được tạo lúc chạy trong `game.js` bằng `beep`, `noiseHit`, `blip`, bảng `sfx(n)`, các chuông vùng và nhạc sảnh 8 ô nhịp (`musicTick`); mưa và gió là nhiễu liên tục nên không có thời lượng cố định. Vì đã chạy offline, **chưa tạo tệp** cho fox-runner (tránh tăng dung lượng mà không dùng đến); đường dẫn dưới đây là chỗ dành sẵn nếu sau này muốn xuất tệp.

| Khoá / sự kiện | Kênh | Thời lượng đo | Định dạng | Đường dẫn cục bộ (dự kiến) |
|---|---|---|---|---|
| `jump` | sfx | 260 ms | WebAudio | `fox-runner/assets/audio/sfx/jump.wav` |
| `jump2` | sfx | 300 ms | WebAudio | `fox-runner/assets/audio/sfx/jump2.wav` |
| `land` | sfx | 200 ms | WebAudio | `fox-runner/assets/audio/sfx/land.wav` |
| `hit_tree` | sfx | 430 ms | WebAudio | `fox-runner/assets/audio/sfx/hit_tree.wav` |
| `hit_stone` | sfx | 430 ms | WebAudio | `fox-runner/assets/audio/sfx/hit_stone.wav` |
| `revive` | sfx | 430 ms | WebAudio | `fox-runner/assets/audio/sfx/revive.wav` |
| `coin` | sfx | 120 ms | WebAudio | `fox-runner/assets/audio/sfx/coin.wav` |
| `coin_max` | sfx | 120 ms | WebAudio | `fox-runner/assets/audio/sfx/coin_max.wav` |
| `shield_break` | sfx | 280 ms | WebAudio | `fox-runner/assets/audio/sfx/shield_break.wav` |
| `charm_boost` | sfx | 230 ms | WebAudio | `fox-runner/assets/audio/sfx/charm_boost.wav` |
| `powerup_end` | sfx | 210 ms | WebAudio | `fox-runner/assets/audio/sfx/powerup_end.wav` |
| `cub_grab` | sfx | 90 ms | WebAudio | `fox-runner/assets/audio/sfx/cub_grab.wav` |
| `shop_deny` | sfx | 230 ms | WebAudio | `fox-runner/assets/audio/sfx/shop_deny.wav` |
| `ui_tap` | sfx | 80 ms | WebAudio | `fox-runner/assets/audio/sfx/ui_tap.wav` |
| `duck` | sfx | 220 ms | WebAudio | `fox-runner/assets/audio/sfx/duck.wav` |
| `start` | sfx | 390 ms | WebAudio | `fox-runner/assets/audio/sfx/start.wav` |
| `pause` | sfx | 130 ms | WebAudio | `fox-runner/assets/audio/sfx/pause.wav` |
| `smash` | sfx | 330 ms | WebAudio | `fox-runner/assets/audio/sfx/smash.wav` |
| `shield` | sfx | 520 ms | WebAudio | `fox-runner/assets/audio/sfx/shield.wav` |
| `magnet` | sfx | 380 ms | WebAudio | `fox-runner/assets/audio/sfx/magnet.wav` |
| `slow` | sfx | 580 ms | WebAudio | `fox-runner/assets/audio/sfx/slow.wav` |
| `x2` | sfx | 310 ms | WebAudio | `fox-runner/assets/audio/sfx/x2.wav` |
| `over` | sfx | 670 ms | WebAudio | `fox-runner/assets/audio/sfx/over.wav` |
| `record` | sfx | 550 ms | WebAudio | `fox-runner/assets/audio/sfx/record.wav` |
| `mile` | sfx | 240 ms | WebAudio | `fox-runner/assets/audio/sfx/mile.wav` |
| `equip` | sfx | 90 ms | WebAudio | `fox-runner/assets/audio/sfx/equip.wav` |
| `buy` | sfx | 280 ms | WebAudio | `fox-runner/assets/audio/sfx/buy.wav` |
| `tab` | sfx | 60 ms | WebAudio | `fox-runner/assets/audio/sfx/tab.wav` |
| `hover` | sfx | 50 ms | WebAudio | `fox-runner/assets/audio/sfx/hover.wav` |
| `warn` | sfx | 600 ms | WebAudio | `fox-runner/assets/audio/sfx/warn.wav` |
| `rustle` | sfx | 260 ms | WebAudio | `fox-runner/assets/audio/sfx/rustle.wav` |
| `flip` | sfx | 300 ms | WebAudio | `fox-runner/assets/audio/sfx/flip.wav` |
| `quest` | sfx | 580 ms | WebAudio | `fox-runner/assets/audio/sfx/quest.wav` |
| `storm` | sfx | 1880 ms | WebAudio | `fox-runner/assets/audio/sfx/storm.wav` |
| `zonewarn` | sfx | 470 ms | WebAudio | `fox-runner/assets/audio/sfx/zonewarn.wav` |
| `tick` | sfx | 60 ms | WebAudio | `fox-runner/assets/audio/sfx/tick.wav` |
| `bat` | sfx | 380 ms | WebAudio | `fox-runner/assets/audio/sfx/bat.wav` |
| `hatch` | sfx | 440 ms | WebAudio | `fox-runner/assets/audio/sfx/hatch.wav` |
| `cub` | sfx | 130 ms | WebAudio | `fox-runner/assets/audio/sfx/cub.wav` |
| `cubgold` | sfx | 380 ms | WebAudio | `fox-runner/assets/audio/sfx/cubgold.wav` |
| `jackpot` | sfx | 980 ms | WebAudio | `fox-runner/assets/audio/sfx/jackpot.wav` |
| `combo_lo` | sfx | 100 ms | WebAudio | `fox-runner/assets/audio/sfx/combo_lo.wav` |
| `combo_hi` | sfx | 100 ms | WebAudio | `fox-runner/assets/audio/sfx/combo_hi.wav` |
| `thunder` | sfx | 3980 ms | WebAudio | `fox-runner/assets/audio/sfx/thunder.wav` |
| `splash_big` | sfx | 630 ms | WebAudio | `fox-runner/assets/audio/sfx/splash_big.wav` |
| `splash_small` | sfx | 300 ms | WebAudio | `fox-runner/assets/audio/sfx/splash_small.wav` |
| `bird_chirp` | sfx | 370 ms | WebAudio | `fox-runner/assets/audio/sfx/bird_chirp.wav` |
| `cricket` | sfx | 240 ms | WebAudio | `fox-runner/assets/audio/sfx/cricket.wav` |
| `owl_hoot` | sfx | 1000 ms | WebAudio | `fox-runner/assets/audio/sfx/owl_hoot.wav` |
| `wolf_howl` | sfx | 1350 ms | WebAudio | `fox-runner/assets/audio/sfx/wolf_howl.wav` |
| `swamp_bubble` | sfx | 170 ms | WebAudio | `fox-runner/assets/audio/sfx/swamp_bubble.wav` |
| `zone_chime_0` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_0.wav` |
| `zone_chime_1` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_1.wav` |
| `zone_chime_2` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_2.wav` |
| `zone_chime_3` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_3.wav` |
| `zone_chime_4` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_4.wav` |
| `zone_chime_5` | sfx | 850 ms | WebAudio | `fox-runner/assets/audio/sfx/zone_chime_5.wav` |
| `step_dirt` | sfx | 140 ms | WebAudio | `fox-runner/assets/audio/sfx/step_dirt.wav` |
| `step_grass` | sfx | 170 ms | WebAudio | `fox-runner/assets/audio/sfx/step_grass.wav` |
| `step_snow` | sfx | 150 ms | WebAudio | `fox-runner/assets/audio/sfx/step_snow.wav` |
| `step_swamp` | sfx | 180 ms | WebAudio | `fox-runner/assets/audio/sfx/step_swamp.wav` |
| `lobby-loop` (nhạc sảnh) | bgm | 20000 ms (lặp) | WebAudio | `fox-runner/assets/audio/music/lobby-loop.mp3` |
| `rain`, `wind` (nền môi trường) | sfx | liên tục | WebAudio | không xuất tệp |

Thời lượng của mục 3 đo bằng cách tái tạo tham số trong mã, là giá trị gần đúng so với âm thật.

## 4. Cách tạo lại / đổi âm
`python3 tools/gen-audio.py` (cần `numpy`, `scipy`, `ffmpeg`) ghi lại `audio/*`; sau khi đổi tên/khoá nhớ chạy `node tools/run-tests.mjs` (test `audio-assets.test.mjs` kiểm tệp tồn tại, không hotlink) và `npm run build:check`. Chi tiết từng tệp: `audio/README.md`.
