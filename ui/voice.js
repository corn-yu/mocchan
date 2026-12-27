'use strict';
/* How it sounds. One voice reads the words with a voice of Windows; the other only ever says "もち", and the feeling is all in the tune
   (recordings in voice/, made by tools/voice.py). */
const MOCHI = {
  smile: ['smile1', 'smile2'],
  happy: ['happy1', 'happy2', 'happy3'],
  surprised: ['surprised1'],
  think: ['think1', 'ask1'],
  sleepy: ['sleepy1'],
  sulky: ['sulky1'],
};
const SPELT = { smile1: 'もち', smile2: 'もちもち', happy1: 'もちー！', happy2: 'もちもちっ！', happy3: 'もっちー！', surprised1: 'もちっ！？', ask1: 'もち？', think1: 'もちー…', sleepy1: 'もちぃ…', sulky1: 'もちっ' };
/* longer words, more もち: one to four. The same words always give the same ones, so that bubble and voice agree */
function mochiWords(t, mood) {
  const a = MOCHI[mood] || MOCHI.smile,
    n = Math.min(4, 1 + Math.floor(t.length / 25)),
    o = Array.from({ length: n }, (_, i) => a[(t.length + i) % a.length]);
  if (/[?？]\s*$/.test(t)) o[n - 1] = 'ask1';
  return o;
}
const localVoices = () => speechSynthesis.getVoices().filter(v => v.lang.startsWith('ja') && v.localService);
speechSynthesis.getVoices(); // they are fetched in the background; asking early has them ready
let playing = null,
  turn = 0;
function silence() {
  turn++;
  speechSynthesis.cancel();
  playing?.pause();
  playing = null;
}
async function sound(s, t, mood) {
  silence();
  if (s.voice === 'none' || !s.vol || !t) return;
  if (s.voice === 'mochi') {
    const my = turn;
    for (const w of mochiWords(t, mood)) {
      const a = (playing = new Audio(`voice/${s.kind}-${w}.mp3`));
      a.volume = s.vol / 100;
      a.preservesPitch = false;
      a.playbackRate = Math.min(2, Math.max(0.5, s.pitch / 1.5));
      const over = new Promise(r => (a.onended = a.onerror = a.onpause = r));
      await a.play().catch(() => {});
      if (!a.paused) await over;
      if (my !== turn) return;
      await new Promise(r => setTimeout(r, 110 / s.speed));
      if (my !== turn) return;
    }
    return;
  }
  const u = new SpeechSynthesisUtterance(t),
    v = localVoices()[0];
  u.lang = 'ja-JP';
  if (v) u.voice = v;
  u.pitch = s.pitch;
  u.rate = s.speed;
  u.volume = s.vol / 100;
  const over = new Promise(r => (u.onend = u.onerror = r));
  speechSynthesis.speak(u);
  await over;
}
const shown = (s, t, mood) => (s.voice === 'mochi' && !s.words && t ? mochiWords(t, mood).map(w => SPELT[w]).join(' ') : t);
