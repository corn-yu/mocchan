registerProcessor(
  'mic',
  class extends AudioWorkletProcessor {
    process([i]) {
      if (i[0]?.length) this.port.postMessage(i[0].slice());
      return true;
    }
  },
);
