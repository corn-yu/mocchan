'use strict';
/* Turns speech into words, in a process of its own: should it fall over, the character stays. */
const dir = process.argv[2];
process.chdir(dir); // the library cannot cope with Japanese letters in a path, so it is only ever given bare file names
const { OfflineRecognizer } = require('sherpa-onnx-node');
let r = null;
process.parentPort.on('message', ({ data: { id, pcm } }) => {
  try {
    r ||= new OfflineRecognizer({
      featConfig: { sampleRate: 16000, featureDim: 80 },
      decodingMethod: 'modified_beam_search',
      modelConfig: { transducer: { encoder: 'encoder.onnx', decoder: 'decoder.onnx', joiner: 'joiner.onnx' }, tokens: 'tokens.txt', numThreads: 2, provider: 'cpu' },
    });
    let text = '';
    if (pcm) {
      const s = r.createStream();
      s.acceptWaveform({ sampleRate: 16000, samples: new Float32Array(pcm) });
      r.decode(s);
      text = r.getResult(s).text || '';
    }
    process.parentPort.postMessage({ id, text });
  } catch (e) {
    process.parentPort.postMessage({ id, err: String(e.message || e).slice(0, 300) });
  }
});
