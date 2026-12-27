// Ví dụ chạy thử END-TO-END (không cần trình duyệt/Key/PDF thật):
//   mảng batchResults (JSON AI đã đọc 43 batch × 5 trang của "HSK3 (3.0)") + 60 tệp audio 01-1.mp3 … 08-4.mp3
//   -> mergeScanBatches -> attachAudiosToLessons -> buildStudyRoadmap (45 ngày) -> roadmapToNodes -> tách nội dung nặng (hồ sơ nhỏ)
//   node tools/scan-demo.mjs [totalDays=45] [NHAP_MON|TU_LUYEN|KHO_LUYEN|LUYEN_NGUC] [--json out.json]
import { writeFileSync } from 'node:fs';
import { makeHsk3Batches, makeAudioNames, toFiles } from '../src/lib/scan/fixtures/hsk3Batches.mjs';
import { mergeScanBatches, attachAudiosToLessons } from '../src/lib/scan/scanMerge.js';
import { buildStudyRoadmap, roadmapToNodes } from '../src/lib/scan/studyRoadmap.js';
import { splitHeavyLessons, bytesOf } from '../src/lib/scan/pathContent.js';

const args = process.argv.slice(2), jsonAt = args.indexOf('--json'), pos = args.filter((a, i) => !a.startsWith('--') && i !== jsonAt + 1);
const totalDays = Number(pos[0]) || 45, difficulty = pos[1] || 'TU_LUYEN';

const batchResults = makeHsk3Batches();                       // ← thay bằng kết quả thật của scanPdfFile().batchResults
const audioFiles = toFiles(makeAudioNames());                 // ← thay bằng các File người dùng chọn (hoặc extractAudioFromZip(zip))
const mergeReport = {}, audioReport = {};
const lessons = mergeScanBatches(batchResults, mergeReport);
const withAudio = attachAudiosToLessons(lessons, audioFiles, audioReport);
const roadmap = buildStudyRoadmap(withAudio, { totalDays, difficulty, autoFlashcard: true });
const nodes = roadmapToNodes(roadmap), slim = splitHeavyLessons(nodes);

console.log(`📚 ${batchResults.length} batch -> ${lessons.length} bài | gộp ${mergeReport.duplicatesRemoved} mục trùng, loại ${mergeReport.orphanItems} mục không thuộc bài nào (phụ lục)`);
console.log(`🎧 ${audioReport.matched}/${audioFiles.length} audio đã gắn | chưa khớp: ${audioReport.unmatched.length}`);
withAudio.forEach(l => console.log(`   Bài ${l.lessonNumber} ${l.title}: ${l.vocabulary.length} từ · ${l.keySentences.length} câu · ${l.grammarPoints.length} ngữ pháp · trang ${l.pageRange.join('-')} · ${l.audios.length} audio (${l.audios[0].fileName} … ${l.audios.at(-1).fileName})`));
console.log(`\n🗺️  Lộ trình ${roadmap.totalDays} ngày · ${roadmap.difficulty}: ${roadmap.stats.lessonDays} ngày học, ${roadmap.stats.reviewDays} ôn tập, ${roadmap.stats.bossDays} Boss · ${roadmap.flashcards.length} flashcard`);
roadmap.warnings.forEach(w => console.log('   ⚠', w));
const icon = { LESSON: '📖', REVIEW: '🔁', BOSS: '👹' };
roadmap.days.forEach(d => console.log(`  Ngày ${String(d.day).padStart(3)} ${icon[d.type]} ${d.title}` + (d.type === 'LESSON' ? `  [${d.vocabulary.length} từ, ${d.keySentences.length} câu, ${d.audios.map(a => a.trackCode || a.fileName).join(' ')}]` : `  [${d.questions.length} câu hỏi]`)));
console.log(`\n💾 Dung lượng nodes trong hồ sơ: ${(bytesOf(nodes) / 1024).toFixed(0)} KB nếu để nguyên -> ${(bytesOf(slim.nodes) / 1024).toFixed(0)} KB sau khi tách nội dung nặng sang ${slim.chunks.length} tài liệu riêng (${(bytesOf(slim.content) / 1024).toFixed(0)} KB).`);
if (jsonAt >= 0) { writeFileSync(args[jsonAt + 1] || 'roadmap.json', JSON.stringify({ roadmap, nodes: slim.nodes }, null, 1)); console.log('Đã ghi', args[jsonAt + 1] || 'roadmap.json'); }
