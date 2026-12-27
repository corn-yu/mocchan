'use strict';
/* The rice cake: soft, white, round, a little wider than tall, with a tiny face. */
const HATS = {
  leaf: '<path d="M100 38q-4-16 2-24" stroke="#7a9a5a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M102 16q22-14 36 2q-20 14-36-2" fill="#8fc46b"/>',
  ribbon: '<path d="M100 38q-26-22-30-4t30 4q26-22 30-4t-30 4" fill="#ff9db5"/><circle cx="100" cy="37" r="7" fill="#f47c9b"/>',
  cap: '<path d="M62 48q2-32 38-32t38 32z" fill="#6aa7e8"/><path d="M58 48h70q22 0 30 8H60q-6-3-2-8" fill="#4d8bd0"/>',
  mikan: '<ellipse cx="100" cy="28" rx="25" ry="20" fill="#ffab3d"/><path d="M100 10q4-9 15-6q-3 9-15 6" fill="#79b356"/><circle cx="92" cy="22" r="1.6" fill="#ec8f1c"/><circle cx="108" cy="30" r="1.6" fill="#ec8f1c"/>',
  phones: '<path d="M34 96Q32 26 100 26t66 70" fill="none" stroke="#5a5470" stroke-width="8"/><rect x="20" y="84" width="22" height="36" rx="11" fill="#ff8fa8"/><rect x="158" y="84" width="22" height="36" rx="11" fill="#ff8fa8"/>',
  glasses: '<g fill="#ffffff55" stroke="#4a3b3b" stroke-width="3.5"><circle cx="80" cy="102" r="14"/><circle cx="120" cy="102" r="14"/><path d="M94 100q6-5 12 0" fill="none"/></g>',
  scarf: '<path d="M26 126q74 34 148 0l1 17q-75 32-150 0z" fill="#e2705d"/><path d="M134 144l16-4 6 24-15 3z" fill="#cc5846"/>',
  flower: '<path d="M48 58Q100 20 152 58" fill="none" stroke="#7fae62" stroke-width="6"/>' + [[56, 51, '#ff9db5'], [78, 41, '#ffd45e'], [100, 38, '#c5b0f5'], [122, 41, '#ff9db5'], [144, 51, '#ffd45e']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/><circle cx="${x}" cy="${y}" r="3.5" fill="#fff8e2"/>`).join(''),
  star: '<path d="M136 26l5.5 12 13 1.5-9.7 8.8 2.6 13-11.4-6.500-11.400 6.500 2.600-13-9.700-8.800 13-1.500z" fill="#ffd043" stroke="#e5ac18" stroke-width="2" stroke-linejoin="round"/>',
  crown: '<path d="M70 46l-6-32 20 14 16-22 16 22 20-14-6 32q-30-8-60 0z" fill="#ffcf4a" stroke="#dfa51f" stroke-width="2.5" stroke-linejoin="round"/><circle cx="100" cy="32" r="5" fill="#ec6a7d"/>',
};
const dot = (x, o = '') => `<g class="eye"><ellipse cx="${x}" cy="102" rx="5" ry="6.2" fill="#4a3b3b"/><circle cx="${x + 1.6}" cy="99.6" r="1.7" fill="#fff"/>${o}</g>`,
  arc = (x, d) => `<path d="M${x - 7} 103q7 ${d} 14 0" class="ln"/>`;
const FACES = {
  smile: dot(80) + dot(120) + '<path d="M91 110q9 9 18 0" class="ln"/>',
  happy: arc(80, -9) + arc(120, -9) + '<path d="M90 109h20q-1 13-10 13t-10-13" fill="#e8798a"/>',
  surprised: dot(80) + dot(120) + '<ellipse cx="100" cy="115" rx="5" ry="6.5" fill="#d96f80"/>',
  think: dot(80) + dot(120) + '<path d="M93 113q4-4 7 0t7 0" class="ln"/><path d="M73 90q6-4 12-3M116 84q6-4 12-1" class="ln"/>',
  sleepy: arc(80, 6) + arc(120, 6) + '<path d="M95 113q5 5 10 0" class="ln"/><text x="146" y="62" class="zz">z</text><text x="158" y="44" class="zz z2">z</text>',
  sulky: dot(80) + dot(120) + '<path d="M92 114q8-7 16 0" class="ln"/><path d="M72 91l14 4M128 91l-14 4" class="ln"/>',
};
const MOUTH = / *<path d="M(?:9[0-5]) 1\d\d[^>]*\/>|<ellipse cx="100"[^>]*\/>/;
const face = (char, mood) => {
  const f = FACES[mood] || FACES.smile;
  return char === 'chick' ? f.replace(MOUTH, beak(mood)) : f;
};
const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/* round and only a little settled by its own weight, with a tiny face very high up: as its inventor wants it */
const RICE = 'M100 34C148 34 177 67 178 105C179 139 147 154 108 154H92C53 154 21 139 22 105C23 67 52 34 100 34Z',
  HIGH = 'translate(100 60) scale(.56) translate(-100 -106)';
const BODY = 'M100 34C148 34 177 66 177 104C177 138 146 154 100 154S23 138 23 104C23 66 52 34 100 34Z';
function body(char, c) {
  const d = shade(c, 0.8),
    p = (x, o = '') => `<path d="${x}" fill="url(#mg)" stroke="${d}" stroke-width="2.5" stroke-linejoin="round" ${o}/>`;
  if (char === 'cat') return p('M168 128q34-4 24-36q-4-10-12-3q6 24-22 24z') + p('M42 66L46 20Q66 28 82 42z') + p('M158 66L154 20Q134 28 118 42z') + '<path d="M51 47l3-16q9 4 15 11zM149 47l-3-16q-9 4-15 11z" fill="#ffb3c0"/>' + p(BODY);
  if (char === 'ghost') return p('M100 24C148 24 168 62 168 104V150q-11 9-22 0t-23 0-23 0-23 0-23 0-22 0V104C32 62 52 24 100 24Z');
  if (char === 'cloud') return p('M46 152C8 152 2 108 34 100C24 66 62 46 82 62C94 24 146 28 150 66C186 58 204 96 178 114C196 134 178 152 156 152Z');
  if (char === 'chick') return p('M30 96q-22 6-16 28q14 6 26-8z') + p('M170 96q22 6 16 28q-14 6-26-8z') + p('M96 36q-10-18 2-24q0 10 6 12q4-10 12-8q-6 8-6 20z') + p(BODY);
  if (char === 'robot') return `<path d="M100 40V20" stroke="${d}" stroke-width="5"/><circle cx="100" cy="15" r="7" fill="#ff8d7a"/>` + p('M22 88h-8q-5 0-5 6v18q0 6 5 6h8zM178 88h8q5 0 5 6v18q0 6-5 6h-8z') + p('M50 38H150Q178 38 178 66V126Q178 154 150 154H50Q22 154 22 126V66Q22 38 50 38Z') + '<rect x="42" y="74" width="116" height="60" rx="22" fill="#fff" opacity=".75"/>';
  return p(char === 'mochi' ? RICE : BODY);
}
/* a chick has a beak where the others have a mouth */
const beak = m => (m === 'happy' || m === 'surprised' ? '<path d="M90 108l10-5 10 5-10 4z" fill="#f59a3c"/><path d="M92 112l8 9 8-9-8 3z" fill="#e07f22"/>' : '<path d="M90 109l10-5 10 5-10 8z" fill="#f59a3c"/>');
function mochi({ char = 'mochi', color = '#ffffff', hat = '' } = {}, mood = 'smile') {
  const own = char === 'mochi',
    id = 'mg' + ++mochi.n;
  return `<svg viewBox="0 0 200 170" aria-hidden="true"><defs><radialGradient id="${id}" cx=".4" cy=".28" r=".85"><stop offset="0" stop-color="${color}"/><stop offset=".6" stop-color="${color}"/><stop offset="1" stop-color="${shade(color, 0.88)}"/></radialGradient></defs>
  <g class="bd">${body(char, color).replaceAll('#mg', '#' + id)}
  <path d="${own ? "M37 96q5-22 22-36" : "M52 74q12-20 34-25"}" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".85"/>
  <g class="fc" ${own ? `transform="${HIGH}"` : ''}><ellipse cx="62" cy="115" rx="10" ry="6" fill="#ffb3c0" opacity=".75"/><ellipse cx="138" cy="115" rx="10" ry="6" fill="#ffb3c0" opacity=".75"/>${face(char, mood)}${hat === 'glasses' ? HATS.glasses : ''}</g>${hat && hat !== 'glasses' ? `<g ${own && hat === 'cap' ? 'transform="translate(0 -9)"' : ''}>${HATS[hat] || ''}</g>` : ''}</g></svg>`;
}
mochi.n = 0;
/* a green book with the sign for a link on its cover, held in both hands: it is looking something up */
const LINK = '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.200a4.5 4.5 0 0 0-6.4-6.400l-1.2 1.200M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.200a4.5 4.5 0 0 0 6.4 6.400l1.2-1.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';
const book = c => `<svg viewBox="0 0 120 74" aria-hidden="true"><path d="M12 10Q36 2 60 10Q84 2 108 10V20H12z" fill="#fffdf4" stroke="#cfc6a8" stroke-width="1.5"/><g class="leaf"><path d="M60 10Q78 3 100 8V18H60z" fill="#fff" stroke="#d9d1b6" stroke-width="1.5"/></g>
  <path d="M8 14Q34 8 60 15Q86 8 112 14V66Q86 60 60 68Q34 60 8 66z" fill="#3f9b57" stroke="#2a7040" stroke-width="3" stroke-linejoin="round"/><path d="M60 15V68" stroke="#2a7040" stroke-width="3"/><path d="M15 21Q34 16 53 21M67 21Q86 16 105 21" fill="none" stroke="#7cc98e" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="60" cy="41" r="18" fill="#fffdf4" stroke="#2a7040" stroke-width="2.5"/><g transform="translate(45.6 26.6) scale(1.2)" color="#23703c">${LINK}</g>
  <g fill="${c}" stroke="${shade(c, 0.8)}" stroke-width="2.5"><ellipse cx="9" cy="47" rx="8" ry="10"/><ellipse cx="111" cy="47" rx="8" ry="10"/></g></svg>`;
