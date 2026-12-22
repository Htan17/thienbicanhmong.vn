// Bộ tạo AudioContext độc lập; toàn bộ nhạc/SFX và lịch phát vẫn do gameplay hiện tại điều khiển.
// Tối ưu: mọi nguồn âm đi qua 1 bus master (nén động chống vỡ tiếng khi nhiều hiệu ứng chồng nhau),
// tạm dừng AudioContext khi ẩn tab/thoát trang để tiết kiệm CPU và pin, giới hạn số giọng đồng thời.
const MAX_VOICES = 18;
let patched = false, voices = 0;
function install(ctx) {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
  const out = ctx.createGain(); out.gain.value = 0.9;
  comp.connect(out); out.connect(ctx.destination);
  if (!patched) {   // trang game chạy trong iframe riêng nên vá connect() ở đây không ảnh hưởng app chính
    patched = true;
    const orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dst, ...r) { return orig.call(this, dst === ctx.destination ? comp : dst, ...r); };
    const oStart = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) {
      if (voices >= MAX_VOICES) { try { this.disconnect(); } catch (e) {} return; }   // bỏ bớt hiệu ứng thừa thay vì giật tiếng
      voices++; this.addEventListener('ended', () => { voices = Math.max(0, voices - 1); }); return oStart.apply(this, a);
    };
  }
  const sync = () => { try { if (document.hidden) ctx.suspend(); else if (ctx.state === 'suspended') ctx.resume(); } catch (e) {} };
  document.addEventListener('visibilitychange', sync);
}
export function createAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Trình duyệt không hỗ trợ Web Audio API');
  const ctx = new AudioContextClass({ latencyHint: 'interactive' });
  try { install(ctx); } catch (e) {}
  return ctx;
}
