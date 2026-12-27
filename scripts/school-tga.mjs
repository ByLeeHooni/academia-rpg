import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
export function readTGA(b) {
  if (b[1] !== 1 || b[2] !== 1) return null;
  let w = b.readUInt16LE(12),
    h = b.readUInt16LE(14),
    stride = b[7] / 8,
    start = 18 + b[0],
    offset = start + stride * b.readUInt16LE(5);
  let rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let j = start + b[offset + i] * stride,
      k = (b[17] & 32 ? i : (h - 1 - Math.floor(i / w)) * w + (i % w)) * 4;
    rgba[k] = b[j + 2];
    rgba[k + 1] = b[j + 1];
    rgba[k + 2] = b[j];
    rgba[k + 3] = stride === 4 ? b[j + 3] : 255;
  }
  return sharp(rgba, { raw: { width: w, height: h, channels: 4 } });
}
