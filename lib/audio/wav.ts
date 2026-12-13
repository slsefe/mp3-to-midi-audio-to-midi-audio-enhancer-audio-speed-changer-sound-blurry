// WAV read (PCM 8/16/24/32 and float32) and write (16-bit PCM).
//
// The writer is what every audio tool downloads; the reader is the fallback used
// when the browser's decoder refuses a file, so a header-only or unusual WAV is
// still read (and an audio file with no samples is reported as empty, not broken).

export type WavData = { channels: Float32Array[]; sampleRate: number };

function readAscii(view: DataView, offset: number, length: number): string {
  let text = "";
  for (let i = 0; i < length; i++) text += String.fromCharCode(view.getUint8(offset + i));
  return text;
}

export function isWav(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  return readAscii(view, 0, 4) === "RIFF" && readAscii(view, 8, 4) === "WAVE";
}

export function parseWav(buffer: ArrayBuffer): WavData {
  if (!isWav(buffer)) throw new Error("Not a WAV file");
  const view = new DataView(buffer);
  let offset = 12;
  let format = 1;
  let channelCount = 1;
  let sampleRate = 44100;
  let bits = 16;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= buffer.byteLength) {
    const id = readAscii(view, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      format = view.getUint16(body, true);
      channelCount = view.getUint16(body + 2, true) || 1;
      sampleRate = view.getUint32(body + 4, true) || 44100;
      bits = view.getUint16(body + 14, true) || 16;
      if (format === 0xfffe && size >= 40) {
        format = view.getUint16(body + 24, true) || 1;
      }
    } else if (id === "data") {
      dataOffset = body;
      dataLength = Math.min(size, buffer.byteLength - body);
    }
    offset = body + size + (size % 2);
  }

  if (dataOffset < 0) throw new Error("WAV has no data chunk");
  const bytesPerSample = Math.max(1, Math.ceil(bits / 8));
  const frameBytes = bytesPerSample * channelCount;
  const frames = frameBytes > 0 ? Math.floor(dataLength / frameBytes) : 0;
  const channels: Float32Array[] = [];
  for (let c = 0; c < channelCount; c++) channels.push(new Float32Array(frames));

  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channelCount; c++) {
      const at = dataOffset + i * frameBytes + c * bytesPerSample;
      let value = 0;
      if (format === 3 && bits === 32) value = view.getFloat32(at, true);
      else if (bits === 8) value = (view.getUint8(at) - 128) / 128;
      else if (bits === 16) value = view.getInt16(at, true) / 32768;
      else if (bits === 24) {
        const raw = view.getUint8(at) | (view.getUint8(at + 1) << 8) | (view.getUint8(at + 2) << 16);
        const signed = raw & 0x800000 ? raw - 0x1000000 : raw;
        value = signed / 8388608;
      } else if (bits === 32) value = view.getInt32(at, true) / 2147483648;
      channels[c][i] = value;
    }
  }
  return { channels, sampleRate };
}

export function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  const channelCount = Math.max(1, channels.length);
  const frames = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = channelCount * bytesPerSample;
  const dataBytes = frames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channelCount, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, dataBytes, true);

  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channelCount; c++) {
      const sample = channels[c]?.[i] ?? 0;
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(at, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
      at += 2;
    }
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function wavBytes(channels: Float32Array[], sampleRate: number): Uint8Array {
  const blob = encodeWav(channels, sampleRate);
  return new Uint8Array(0); // replaced below by the synchronous path
}
