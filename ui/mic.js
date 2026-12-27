'use strict';
/* Listens from a press until the talking stops. Nothing is recorded at any other time. */
const Mic = { on: null };
const loud = b => {
  let s = 0;
  for (const v of b) s += v * v;
  return Math.sqrt(s / b.length);
};
/* wait: seconds until somebody has to have begun. Resolves with 16 kHz samples, or null when nobody spoke. */
async function listen(wait, level) {
  if (Mic.on) return null;
  const me = (Mic.on = { stop: null });
  let ctx, stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    ctx = new AudioContext({ sampleRate: 16000 });
    await ctx.audioWorklet.addModule('mic-worklet.js');
    const src = ctx.createMediaStreamSource(stream),
      node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
    return await new Promise(done => {
      const all = [];
      let floor = 0.01,
        hot = 0,
        begun = -1,
        last = 0,
        n = 0; // blocks of 128 samples: 8 ms
      const end = ok => {
        node.port.onmessage = null;
        if (!ok || begun < 0) return done(null);
        const a = all.slice(Math.max(0, begun - 40), last + 40), // a third of a second around it
          out = new Float32Array(a.length * 128);
        a.forEach((b, i) => out.set(b, i * 128));
        const top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
        if (top > 0) for (let i = 0; i < out.length; i++) out[i] *= Math.min(8, 0.7 / top);
        done(out);
      };
      me.stop = end;
      node.port.onmessage = e => {
        const v = loud(e.data);
        all.push(e.data);
        n++;
        // the noise of the room: follows quiet quickly and loud slowly
        floor += (v - floor) * (v < floor ? 0.1 : begun < 0 ? 0.002 : 0.0004);
        const yes = v > Math.max(0.006, floor * 2.6);
        hot = yes ? Math.min(hot + 1, 40) : Math.max(0, hot - 1);
        if (hot > 9) {
          if (begun < 0) begun = n - 10;
          last = n;
        }
        if (n % 8 === 0) level?.(Math.min(1, v * 12), begun >= 0);
        if (begun < 0 ? n > wait * 125 : n - last > 112 || n > 25 * 125) end(true);
      };
      src.connect(node);
    });
  } finally {
    stream?.getTracks().forEach(t => t.stop());
    ctx?.close();
    Mic.on = null;
  }
}
