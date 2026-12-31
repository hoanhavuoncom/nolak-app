import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, '../public');
const svgPath = path.join(publicDir, 'favicon.svg');

/**
 * Pure Node.js PNG encoder + supersampled polygon rasterizer
 * Reads exact brand paths from public/favicon.svg to produce crisp 16x16 and 32x32 PNGs.
 */

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function parseSimpleSvgPath(d) {
  const tokens = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+/g) || [];
  const pts = [];
  let i = 0;
  let cmd = '';
  let x = 0;
  let y = 0;

  while (i < tokens.length) {
    if (/^[MLHVZmlhvz]$/.test(tokens[i])) {
      cmd = tokens[i++];
    }
    if (cmd === 'Z' || cmd === 'z') {
      continue;
    }
    if (cmd === 'M' || cmd === 'L') {
      x = parseFloat(tokens[i++]);
      y = parseFloat(tokens[i++]);
      pts.push([x, y]);
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'H') {
      x = parseFloat(tokens[i++]);
      pts.push([x, y]);
    } else if (cmd === 'V') {
      y = parseFloat(tokens[i++]);
      pts.push([x, y]);
    } else {
      throw new Error(`Unsupported SVG command in favicon: ${cmd}`);
    }
  }
  return pts;
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function insideRoundedRect(px, py, x, y, w, h, r) {
  if (px < x || px > x + w || py < y || py > y + h) return false;
  const rx = Math.max(0, Math.min(r, w / 2, h / 2));
  const innerX = px < x + rx ? x + rx : px > x + w - rx ? x + w - rx : px;
  const innerY = py < y + rx ? y + rx : py > y + h - rx ? y + h - rx : py;
  const dx = px - innerX;
  const dy = py - innerY;
  return dx * dx + dy * dy <= rx * rx;
}

function renderFavicon(svgText, size) {
  const rectMatch = svgText.match(/<rect[^>]*rx="([^"]+)"[^>]*fill="([^"]+)"/);
  const rectRadius = rectMatch ? parseFloat(rectMatch[1]) : 7;
  const bgRgb = hexToRgb(rectMatch ? rectMatch[2] : '#1E3A8A');

  const gMatch = svgText.match(/<g[^>]*transform="translate\(([^,]+),\s*([^)]+)\)\s*scale\(([^)]+)\)"/);
  const tx = gMatch ? parseFloat(gMatch[1]) : 0;
  const ty = gMatch ? parseFloat(gMatch[2]) : 0;
  const sc = gMatch ? parseFloat(gMatch[3]) : 1;

  const pathMatches = [...svgText.matchAll(/<path[^>]*d="([^"]+)"[^>]*fill="([^"]+)"/g)];
  const shapes = pathMatches.map((m) => ({
    poly: parseSimpleSvgPath(m[1]).map(([px, py]) => [tx + px * sc, ty + py * sc]),
    rgb: hexToRgb(m[2]),
  }));

  // 8x8 supersampling for crisp edges at 16x16 and 32x32
  const ss = 8;
  const rgba = Buffer.alloc(size * size * 4);
  const sampleCount = ss * ss;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let aSum = 0;

      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const vx = ((x + (sx + 0.5) / ss) / size) * 32;
          const vy = ((y + (sy + 0.5) / ss) / size) * 32;

          if (!insideRoundedRect(vx, vy, 0, 0, 32, 32, rectRadius)) {
            continue;
          }

          let pixelRgb = bgRgb;
          for (let s = 0; s < shapes.length; s++) {
            if (pointInPolygon(vx, vy, shapes[s].poly)) {
              pixelRgb = shapes[s].rgb;
            }
          }
          rSum += pixelRgb[0];
          gSum += pixelRgb[1];
          bSum += pixelRgb[2];
          aSum += 1;
        }
      }

      const idx = (y * size + x) * 4;
      if (aSum === 0) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      } else {
        rgba[idx] = Math.round(rSum / aSum);
        rgba[idx + 1] = Math.round(gSum / aSum);
        rgba[idx + 2] = Math.round(bSum / aSum);
        rgba[idx + 3] = Math.round((aSum / sampleCount) * 255);
      }
    }
  }

  return encodePngRgba(size, size, rgba);
}

const svgText = fs.readFileSync(svgPath, 'utf8');
for (const size of [16, 32]) {
  const outPath = path.join(publicDir, `favicon-${size}x${size}.png`);
  const png = renderFavicon(svgText, size);
  fs.writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
