import zlib from 'node:zlib';

export interface DishPalette {
  bg: [number, number, number];
  table: [number, number, number];
  main: [number, number, number];
  accent: [number, number, number];
  garnish: [number, number, number];
}

const DEFAULT_PALETTES: DishPalette[] = [
  { bg: [255, 246, 232], table: [224, 191, 152], main: [255, 206, 68], accent: [226, 62, 46], garnish: [66, 165, 78] },
  { bg: [253, 242, 233], table: [215, 178, 140], main: [198, 92, 42], accent: [158, 42, 32], garnish: [84, 160, 72] },
  { bg: [242, 250, 244], table: [210, 226, 214], main: [46, 138, 68], accent: [248, 228, 162], garnish: [86, 178, 102] },
  { bg: [248, 244, 238], table: [212, 196, 176], main: [236, 192, 102], accent: [118, 68, 48], garnish: [68, 148, 72] },
  { bg: [255, 248, 238], table: [228, 198, 162], main: [188, 108, 44], accent: [246, 242, 232], garnish: [72, 156, 78] },
  { bg: [249, 247, 242], table: [220, 212, 200], main: [238, 228, 204], accent: [148, 122, 98], garnish: [78, 154, 84] },
];

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function pickPaletteForSeed(seed: string): DishPalette {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  }
  return DEFAULT_PALETTES[Math.abs(hash) % DEFAULT_PALETTES.length]!;
}

/**
 * Generates a vibrant, appetizing 640x420 PNG dish illustration in pure TypeScript
 * (zero external image library dependency) so uploaded recipe images become real WebP files in Mealie.
 */
export function generateRecipePng(seedName: string, customPalette?: DishPalette): Buffer {
  const width = 640;
  const height = 420;
  const pal = customPalette || pickPaletteForSeed(seedName);

  // Raw scanlines: 1 filter byte (0) + width * 3 RGB bytes per row
  const stride = 1 + width * 3;
  const raw = Buffer.alloc(stride * height);

  const setPixel = (x: number, y: number, rgb: [number, number, number]) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const off = y * stride + 1 + x * 3;
    raw[off] = rgb[0];
    raw[off + 1] = rgb[1];
    raw[off + 2] = rgb[2];
  };

  const fillEllipse = (cx: number, cy: number, rx: number, ry: number, rgb: [number, number, number]) => {
    const x0 = Math.max(0, Math.floor(cx - rx));
    const x1 = Math.min(width - 1, Math.ceil(cx + rx));
    const y0 = Math.max(0, Math.floor(cy - ry));
    const y1 = Math.min(height - 1, Math.ceil(cy + ry));
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 > 1) continue;
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / rx;
        if (dx * dx + dy2 <= 1) setPixel(x, y, rgb);
      }
    }
  };

  // Background + table horizon
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0;
    const rgb = y < 290 ? pal.bg : pal.table;
    for (let x = 0; x < width; x++) {
      const off = y * stride + 1 + x * 3;
      raw[off] = rgb[0];
      raw[off + 1] = rgb[1];
      raw[off + 2] = rgb[2];
    }
  }

  // Plate shadow + ceramic rim + inner plate
  fillEllipse(320, 232, 204, 152, [210, 200, 188]);
  fillEllipse(320, 216, 198, 148, [255, 255, 255]);
  fillEllipse(320, 216, 166, 122, [249, 247, 241]);

  // Main food clusters
  const mainSpots: Array<[number, number, number, number]> = [
    [255, 195, 58, 48],
    [325, 175, 64, 52],
    [388, 218, 56, 48],
    [285, 252, 60, 48],
    [355, 260, 52, 44],
  ];
  for (const [cx, cy, rx, ry] of mainSpots) {
    fillEllipse(cx, cy, rx, ry, pal.main);
  }

  // Accent chunks
  const accentSpots: Array<[number, number, number, number]> = [
    [245, 232, 34, 22],
    [318, 214, 38, 24],
    [392, 184, 32, 22],
    [340, 276, 34, 20],
    [275, 164, 30, 20],
  ];
  for (const [cx, cy, rx, ry] of accentSpots) {
    fillEllipse(cx, cy, rx, ry, pal.accent);
  }

  // Fresh herb/garnish speckles
  const garnishSpots: Array<[number, number]> = [
    [282, 190],
    [312, 236],
    [352, 198],
    [378, 246],
    [258, 254],
    [334, 164],
    [402, 212],
  ];
  for (const [cx, cy] of garnishSpots) {
    fillEllipse(cx, cy, 8, 5, pal.garnish);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}
