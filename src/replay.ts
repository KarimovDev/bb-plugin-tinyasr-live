// PCM16 WAV for optional playback in Review. Audio never enters IndexedDB.
export function encode(pcm: Float32Array) {
  const samples = new Int16Array(pcm.length);
  for (let i = 0; i < pcm.length; i++)
    samples[i] = Math.round(Math.max(-1, Math.min(1, pcm[i])) * 32767);
  return samples;
}
export function wave(chunks: Int16Array<ArrayBuffer>[]) {
  const header = new ArrayBuffer(44);
  const fields = new DataView(header);
  const bytes = chunks.reduce((n, c) => n + c.byteLength, 0);
  function tag(offset: number, s: string) {
    new Uint8Array(header, offset, 4).set(new TextEncoder().encode(s));
  }
  tag(0, "RIFF");
  fields.setUint32(4, bytes + 36, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  fields.setUint32(16, 16, true);
  fields.setUint16(20, 1, true);
  fields.setUint16(22, 1, true);
  fields.setUint32(24, 16000, true);
  fields.setUint32(28, 32000, true);
  fields.setUint16(32, 2, true);
  fields.setUint16(34, 16, true);
  tag(36, "data");
  fields.setUint32(40, bytes, true);
  return new Blob([header, ...chunks], { type: "audio/wav" });
}
