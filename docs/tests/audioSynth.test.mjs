// Chạy THẬT bộ tạo âm WebAudio (src/lib/audio.js) trên AudioContext giả: mọi khoá × mọi bộ âm phải dựng được đồ thị âm thanh mà không ném lỗi
// (lỗi trong __synthSfx bị nuốt im lặng => người dùng chỉ thấy "mất tiếng", nên cần test này), và phải có chuỗi mở rộng: nén + hồi âm + nhiều lớp.
import test from 'node:test';
import assert from 'node:assert/strict';

const made = { osc: 0, gain: 0, filter: 0, conv: 0, comp: 0 };
const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} });
const node = (extra = {}) => ({ connect() {}, disconnect() {}, ...extra });
class FakeCtx {
  constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 8000; this.destination = node(); }
  resume() { return Promise.resolve(); }
  createGain() { made.gain++; return node({ gain: param() }); }
  createOscillator() { made.osc++; return node({ frequency: param(), detune: param(), start() {}, stop() {}, type: 'sine' }); }
  createBiquadFilter() { made.filter++; return node({ frequency: param(), Q: param(), type: 'lowpass' }); }
  createDynamicsCompressor() { made.comp++; return node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }); }
  createConvolver() { made.conv++; return node({ buffer: null }); }
  createBuffer(ch, len) { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { getChannelData: (c) => d[c] }; }
}
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.AudioContext = FakeCtx;
globalThis.document = { addEventListener() {}, body: {}, documentElement: {}, baseURI: 'http://localhost/', createElement: () => ({ setAttribute() {} }) };
globalThis.MutationObserver = class { observe() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
let fakeNow = 1e12; Date.now = () => (fakeNow += 100);   // mỗi lần gọi cách nhau 100ms để bộ chống nổ âm (30ms) không bỏ qua khoá nào
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { AUDIO_URLS } = await import('../src/lib/audio.js');
const { SOUND_KEYS } = await import('../src/features/personalization/soundCatalog.js');

test('mọi khoá × mọi bộ âm dựng được đồ thị âm thanh, không lỗi', () => {
  for (const pack of ['default', 'chime', 'retro', 'crystal', 'thunder', 'bamboo', 'scifi', 'taiko', 'vocucam']) {
    window.__sfxPack = pack;
    for (const k of SOUND_KEYS) {
      window.__sfxLastError = null;
      window.__synthSfx(k);
      assert.equal(window.__sfxLastError, null, `${pack}/${k}: ${window.__sfxLastError && window.__sfxLastError.message}`);
    }
  }
  assert.ok(made.osc > SOUND_KEYS.length, 'phải có nhiều dao động (nhiều lớp)');
  assert.equal(made.comp, 1, 'chỉ 1 bộ nén cho cả phiên');
  assert.equal(made.conv, 1, 'chỉ 1 hồi âm cho cả phiên (tạo 1 lần)');
  assert.ok(made.filter > 0, 'sóng vuông/răng cưa phải qua bộ lọc thông thấp');
});

test('không còn khoá nhạc nền trong AUDIO_URLS', () => { assert.equal('BGM' in AUDIO_URLS, false); });
