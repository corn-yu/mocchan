"""Makes the "もち" voices in ui/voice from the free HTS Voice "Mei" (CC BY 3.0, Nagoya Institute of Technology).
The melody is thrown away and drawn anew for each feeling; the throat is made smaller (formants up), as for a tiny creature."""
import numpy as np, pyopenjtalk, pyworld as pw, subprocess, os, sys
from scipy.signal import butter, sosfilt
SR = 48000
KIND = {'chibi': (470, 1.20, 1.0, 0.0), 'puni': (600, 1.36, 0.88, 0.0), 'fuwa': (390, 1.12, 1.12, 0.35), 'ko': (740, 1.50, 0.8, 0.05)}  # height, throat, length, breath
# text, length, melody in semitones over the word (time 0..1)
SAY = {
 'smile1': ('もち', 1.0, [(0, 0), (.35, 3), (.6, 1), (1, 4)]),
 'smile2': ('もちもち', .95, [(0, 0), (.22, 4), (.45, 0), (.7, 5), (1, 2)]),
 'happy1': ('もちー', 1.0, [(0, 0), (.25, 5), (.5, 4), (.8, 9), (1, 7)]),
 'happy2': ('もちもちっ', .8, [(0, 2), (.2, 7), (.45, 3), (.75, 11), (1, 9)]),
 'happy3': ('もっちー', .95, [(0, 0), (.3, 3), (.55, 8), (1, 5)]),
 'surprised1': ('もちっ', .75, [(0, 0), (.4, 6), (1, 13)]),
 'ask1': ('もち', 1.15, [(0, 1), (.4, 0), (.65, 1), (1, 9)]),
 'think1': ('もちー', 1.25, [(0, 1), (.4, 2), (.7, -1), (1, -3)]),
 'sleepy1': ('もちー', 1.7, [(0, 0), (.3, 1), (1, -7)]),
 'sulky1': ('もちっ', .95, [(0, 1), (.4, -1), (1, -5)]),
}
def make(kind, name):
    base, throat, kl, breath = KIND[kind]
    text, ln, mel = SAY[name]
    x, sr = pyopenjtalk.tts(text)
    assert sr == SR
    x = np.pad(x / 32768.0, (0, 2400))
    f0, t = pw.harvest(x, SR, f0_floor=90, f0_ceil=600, frame_period=5)
    sp = pw.cheaptrick(x, f0, t, SR); ap = pw.d4c(x, f0, t, SR)
    e = np.array([np.sqrt(np.sum(x[i*240:i*240+480]**2) / 480 + 1e-12) for i in range(len(f0))])
    on = np.where(e > e.max() * .03)[0]; a, b = max(0, on[0]-2), min(len(f0), on[-1]+4)
    vo = np.where(f0 > 0)[0]; b = min(b, vo[-1])  # the hoarse end of the last sound is left out
    f0, sp, ap = f0[a:b], sp[a:b], ap[a:b]
    n = max(20, int(len(f0) * ln * kl)); 
    # vowels are held, above all the last one; hiss and closure stay short
    last = len(f0) - 1
    while last > 0 and f0[last] > 0: last -= 1
    wt = np.where(f0 > 0, 1.25, .95); wt[last+1:] = 2.1; c = np.concatenate([[0], np.cumsum(wt)[:-1]]); n = max(20, int(c[-1] * ln * kl))
    pos = np.interp(np.linspace(0, c[-1], n), c, np.arange(len(f0))); lo = np.floor(pos).astype(int); hi = np.minimum(lo+1, len(f0)-1); w = (pos-lo)[:, None]
    sp = np.exp(np.log(sp[lo])*(1-w) + np.log(sp[hi])*w); ap = ap[lo]*(1-w) + ap[hi]*w; v = f0[np.round(pos).astype(int)] > 0
    q = np.linspace(0, 1, n); s = np.interp(q, *zip(*mel)); s = np.convolve(np.pad(s, 6, 'edge'), np.hanning(13)/np.hanning(13).sum(), 'valid')
    s += np.sin(2*np.pi*6.2*np.arange(n)*.005) * .35 * np.clip((q-.55)*3, 0, 1)
    nf = np.where(v, base * 2**(s/12), 0.0)
    # a smaller throat: the same colours, higher up. Hiss (ch) is left nearly where it was
    k = np.arange(sp.shape[1])
    for i in range(n):
        th = throat if v[i] else 1 + (throat-1)*.35
        sp[i] = np.interp(k/th, k, sp[i]); ap[i] = np.interp(k/th, k, ap[i])
    if breath: ap = np.clip(ap + breath*np.linspace(.1, 1, ap.shape[1])[None, :]*(1-ap), 0, 1)
    y = pw.synthesize(nf.astype(np.float64), np.ascontiguousarray(sp), np.ascontiguousarray(np.clip(ap, 1e-6, 1-1e-6)), SR, 5)
    y = sosfilt(butter(2, [160, 9500], 'band', fs=SR, output='sos'), y)
    y[:240] *= np.linspace(0, 1, 240); y[-2400:] *= np.cos(np.linspace(0, np.pi/2, 2400))
    y = np.tanh(y / np.abs(y).max() * 1.3); return y / np.abs(y).max() * .8
def save(y, p):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '96k', p], input=y.astype(np.float32).tobytes(), check=True)
if __name__ == '__main__':
    out = os.path.join(os.path.dirname(__file__), '..', 'ui', 'voice'); os.makedirs(out, exist_ok=True); gap = np.zeros(int(SR*.35)); demo = []
    for i, k in enumerate(KIND):
        for name in SAY: save(make(k, name), f'{out}/{k}-{name}.mp3')
        demo += [np.concatenate(sum([[make(k, m), gap] for m in ('smile1', 'happy2', 'ask1', 'sulky1', 'happy1')], []))]
        if len(sys.argv) > 1: save(demo[-1], f'{sys.argv[1]}/mocchan-koe-{i+1}.mp3')
