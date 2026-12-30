import test from 'node:test';
import assert from 'node:assert/strict';
import { ttsLangOf, onlineUrl, pcmToWav } from './ttsOnline.js';

test('ttsLangOf: zh giữ vùng, ngôn ngữ khác lấy 2 chữ cái đầu', () => {
    assert.equal(ttsLangOf('zh-CN'), 'zh-CN'); assert.equal(ttsLangOf('zh-TW'), 'zh-TW'); assert.equal(ttsLangOf('zh'), 'zh-CN');
    assert.equal(ttsLangOf('en_US'), 'en'); assert.equal(ttsLangOf('ja-JP'), 'ja'); assert.equal(ttsLangOf('ko-KR'), 'ko'); assert.equal(ttsLangOf(''), 'en');
});
test('onlineUrl mã hoá chữ Hán, cắt 190 ký tự, đọc chậm thêm ttsspeed', () => {
    const u = onlineUrl('你好', 'zh-CN', false); assert.ok(u.includes('tl=zh-CN') && u.includes(encodeURIComponent('你好')) && !u.includes('ttsspeed'));
    assert.ok(onlineUrl('hello', 'en-US', true).includes('ttsspeed=0.3'));
    assert.ok(decodeURIComponent(onlineUrl('a'.repeat(500), 'en-US').split('&q=')[1]).length <= 190);
});
test('pcmToWav: tiêu đề RIFF/WAVE đúng độ dài và tốc độ mẫu', () => {
    const w = pcmToWav(new Uint8Array(10), 24000), v = new DataView(w.buffer);
    assert.equal(w.length, 54); assert.equal(String.fromCharCode(...w.slice(0, 4)), 'RIFF'); assert.equal(String.fromCharCode(...w.slice(8, 12)), 'WAVE');
    assert.equal(v.getUint32(24, true), 24000); assert.equal(v.getUint32(40, true), 10);
});
