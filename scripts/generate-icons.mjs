import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { deflateSync } from "node:zlib"

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), "../public/icons")
mkdirSync(outDir, { recursive: true })

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ]
}

function roundedRect(x, y, r) {
  if (r <= 0) return true
  const dx = Math.max(r - x, 0, x - (1 - r))
  const dy = Math.max(r - y, 0, y - (1 - r))
  if (dx === 0 || dy === 0) return true
  return dx * dx + dy * dy <= r * r
}

function circle(x, y, cx, cy, r) {
  const dx = x - cx
  const dy = y - cy
  return dx * dx + dy * dy <= r * r
}

function triangle(x, y, a, b, c) {
  const sign = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1])
  const d1 = sign([x, y], a, b)
  const d2 = sign([x, y], b, c)
  const d3 = sign([x, y], c, a)
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0
  return !(hasNeg && hasPos)
}

function inBubble(x, y, scale) {
  const sx = 0.5 + (x - 0.5) / scale
  const sy = 0.5 + (y - 0.5) / scale
  if (circle(sx, sy, 0.5, 0.455, 0.225)) return true
  return triangle(sx, sy, [0.305, 0.59], [0.275, 0.79], [0.48, 0.665])
}

function inDot(x, y, scale) {
  const sx = 0.5 + (x - 0.5) / scale
  const sy = 0.5 + (y - 0.5) / scale
  return [0.405, 0.5, 0.595].some((cx) => circle(sx, sy, cx, 0.455, 0.033))
}

function renderIcon(size, { cornerRadius, scale, fullBleed }) {
  const top = [124, 108, 255]
  const bottom = [72, 51, 196]
  const dot = [92, 75, 222]
  const samples = 4
  const rgba = Buffer.alloc(size * size * 4)

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = (px + (sx + 0.5) / samples) / size
          const y = (py + (sy + 0.5) / samples) / size
          if (!fullBleed && !roundedRect(x, y, cornerRadius)) continue
          let color = mix(top, bottom, clamp((x + y) / 2, 0, 1))
          if (inBubble(x, y, scale)) color = inDot(x, y, scale) ? dot : [255, 255, 255]
          r += color[0]
          g += color[1]
          b += color[2]
          a += 1
        }
      }
      const i = (py * size + px) * 4
      if (a === 0) continue
      rgba[i] = Math.round(r / a)
      rgba[i + 1] = Math.round(g / a)
      rgba[i + 2] = Math.round(b / a)
      rgba[i + 3] = Math.round((a / (samples * samples)) * 255)
    }
  }
  return rgba
}

const crcTable = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, "ascii"), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

function png(size, rgba) {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    rows[y * (size * 4 + 1)] = 0
    rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

function writeIcon(name, size, options) {
  writeFileSync(resolve(outDir, name), png(size, renderIcon(size, options)))
}

writeIcon("icon-192.png", 192, { cornerRadius: 0.22, scale: 1, fullBleed: false })
writeIcon("icon-512.png", 512, { cornerRadius: 0.22, scale: 1, fullBleed: false })
writeIcon("icon-maskable-512.png", 512, { cornerRadius: 0, scale: 0.76, fullBleed: true })
writeIcon("apple-touch-icon.png", 180, { cornerRadius: 0, scale: 0.92, fullBleed: true })

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7c6cff"/>
      <stop offset="1" stop-color="#4833c4"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <path fill="#fff" d="M256 118a116 116 0 1 0 59 215l65 22-25-58a116 116 0 0 0-99-179Z"/>
  <circle cx="207" cy="233" r="17" fill="#5c4bde"/>
  <circle cx="256" cy="233" r="17" fill="#5c4bde"/>
  <circle cx="305" cy="233" r="17" fill="#5c4bde"/>
</svg>
`
writeFileSync(resolve(outDir, "icon.svg"), svg)
console.log("Icons written to", outDir)
