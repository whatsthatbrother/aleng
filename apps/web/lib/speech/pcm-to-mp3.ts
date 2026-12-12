import "server-only";
import { Mp3Encoder } from "@breezystack/lamejs";

const CHUNK_SAMPLES = 1152;

/**
 * Encodes 16-bit signed little-endian mono PCM audio into a compressed MP3 byte array.
 * Default 24 kHz mono @ 64 kbps produces crisp speech at ~8 KB/s (~6x smaller than WAV).
 */
export function pcm16ToMp3(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  kbps = 64
): Uint8Array {
  const sampleCount = Math.floor(pcmBuffer.length / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    samples[i] = pcmBuffer.readInt16LE(i * 2);
  }

  const encoder = new Mp3Encoder(1, sampleRate, kbps);
  const chunks: Uint8Array[] = [];
  let totalLength = 0;

  for (let offset = 0; offset < sampleCount; offset += CHUNK_SAMPLES) {
    const slice = samples.subarray(offset, Math.min(offset + CHUNK_SAMPLES, sampleCount));
    const encoded = encoder.encodeBuffer(slice);
    if (encoded.length > 0) {
      chunks.push(encoded);
      totalLength += encoded.length;
    }
  }

  const tail = encoder.flush();
  if (tail.length > 0) {
    chunks.push(tail);
    totalLength += tail.length;
  }

  const out = new Uint8Array(totalLength);
  let pos = 0;
  for (const chunk of chunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  return out;
}
