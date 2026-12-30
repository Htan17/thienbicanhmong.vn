# Giáo trình scan -> Đạo Lộ (chế độ "Từ Giáo Trình")

Luồng (mã nguồn ở `src/lib/scan/`, ghép UI ở `src/features/exam-path/bookPath.js`):

```
PDF scan ──pdf.js canvas──▶ JPEG ~1200px ──▶ 5 trang/batch ──pool 3 luồng──▶ Gemini (schema JSON) ──▶ LƯU TỪNG BATCH (IndexedDB)
   ▼
mergeScanBatches ─▶ attachAudiosToLessons (tệp lẻ hoặc .zip) ─▶ buildStudyRoadmap(totalDays, difficulty, autoFlashcard) ─▶ roadmapToNodes
   ▼
splitHeavyLessons: phần NHẸ vào users/{uid}.examPath, phần NẶNG vào users/{uid}/private/pathbook_{key}_{n}
```

| File | Việc |
|---|---|
| `scanSchema.js` | `SCAN_LIMITS`, `SYSTEM_INSTRUCTION`, `RESPONSE_SCHEMA`, `buildGenerationConfig`, `computeRenderScale`, `parseBatchJson`, `legacyPageToBatch` |
| `scanMerge.js` | `mergeScanBatches`, `parseAudioName`, `attachAudiosToLessons` |
| `studyRoadmap.js` | `layoutRoadmapDays`, `splitLessonsIntoParts`, `buildStudyRoadmap`, `roadmapToNodes`, `buildFlashcards` |
| `scanPipeline.js` | `planBatches`, `runPool` (429/retry/fatal/cancel), `runScanPipeline` (I/O tiêm vào nên test được) |
| `scanRuntime.js` | trình duyệt: `renderPageJpeg`, `callGeminiBatch`, `scanPdfFile` |
| `zipReader.js` | `listZipEntries`, `extractAudioFromZip` |
| `pathContent.js` | `splitHeavyLessons`, `fitNodesToBudget`, `docBudgetFor`, `savePathContent`, `loadLessonFull` |

## Quy ước
- `totalDays` là TỔNG số ngày, đã gồm ngày Ôn Tập (REVIEW) và Boss. Nhịp theo độ khó: Nhập Môn ôn/5 ngày không Boss · Tu Luyện ôn/4, Boss/7 · Khổ Luyện ôn/3, Boss/5 · Luyện Ngục ôn/2, Boss/3. Ngày 1 luôn là bài học; ngày cuối là Boss (hoặc Ôn Tập tổng kết với Nhập Môn). Nội dung quá ít để chia nhỏ hơn thì ngày thừa chuyển thành Ôn Tập và có cảnh báo.
- Tên audio: `01-1.mp3` = bài 1, track 1 (mã `1-1`, khớp mã in trên sách). `Bài 3`, `Day 5`, `第3课` được hiểu là SỐ BÀI. Trong ZIP, tên thư mục cũng được dùng (`Bài 3/2.mp3`). Tệp không nhận ra → nhờ AI nghe như cũ.
- Resume: khoá = dấu vân tay tệp (tên|dung lượng|ngày sửa). Kết quả AI lưu theo batch, ảnh trang lưu riêng cho Khung Tu Luyện.
- Thiết bị khác: ảnh trang và audio nằm trên máy tạo Đạo Lộ; nội dung chữ (từ vựng/câu/ngữ pháp) nằm trên Firestore nên xem được ở mọi máy.

## Kiểm thử
`node tools/run-tests.mjs frontend` (có `scanCurriculum.test.mjs`) · ví dụ: `node tools/scan-demo.mjs 45 TU_LUYEN`.
Cần kiểm tay với Key thật: chất lượng OCR trên trang thật, tên model còn được cấp (`gemini-2.5-flash` có thể bị ngừng — app tự nhảy sang model dự phòng nhưng sẽ không tắt được "suy nghĩ").
