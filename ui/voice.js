'use strict';
/* How it sounds. One voice reads the words with a voice of Windows; the other only ever says "もち", and the feeling is all in the tune. */
const MOCHI = {
  smile: [['もち', 1, 1], ['もちもち', 1.05, 1]],
  happy: [['もちー！', 1.3, 1.15], ['もちもちっ！', 1.35, 1.3]],
  surprised: [['もちっ！？', 1.45, 1.3]],
  think: [['もちぃ…', 0.85, 0.75], ['もち？', 1.1, 0.8]],
  sleepy: [['もちぃ…', 0.7, 0.6]],
  sulky: [['もちっ', 0.75, 1.1]],
};
/* longer words, more もち: one to four */
const mochiWords = (t, mood) => {
  const a = MOCHI[mood] || MOCHI.smile,
    n = Math.min(4, 1 + Math.floor(t.length / 25)),
    m = /[?？]\s*$/.test(t);
  const o = Array.from({ length: n }, (_, i) => a[i % a.length]);
  if (m) o[n - 1] = ['もち？', 1.25, 0.9];
  return o;
};
const localVoices = () => speechSynthesis.getVoices().filter(v => v.lang.startsWith('ja') && v.localService);
speechSynthesis.getVoices(); // they are fetched in the background; asking early has them ready
function sound(s, t, mood) {
  speechSynthesis.cancel();
  if (s.voice === 'none' || !s.vol || !t) return;
  const v = localVoices()[0];
  for (const [x, p, r] of s.voice === 'mochi' ? mochiWords(t, mood) : [[t, 1, 1]]) {
    const u = new SpeechSynthesisUtterance(x);
    u.lang = 'ja-JP';
    if (v) u.voice = v;
    u.pitch = Math.min(2, Math.max(0, s.pitch * p));
    u.rate = Math.min(2.5, Math.max(0.4, s.speed * r));
    u.volume = s.vol / 100;
    speechSynthesis.speak(u);
  }
}
const shown = (s, t, mood) => (s.voice === 'mochi' && !s.words && t ? mochiWords(t, mood).map(a => a[0]).join(' ') : t);
