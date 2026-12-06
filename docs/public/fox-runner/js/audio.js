// Bộ tạo AudioContext độc lập; toàn bộ nhạc/SFX và lịch phát vẫn do gameplay hiện tại điều khiển.
export function createAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error('Trình duyệt không hỗ trợ Web Audio API');
  return new AudioContextClass();
}
