// Draws build/icon.png (512×512): the resonance waveform in white on the teal brand colour.
// Plain zlib + PNG chunks, so no image library is needed.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const S = 512
const px = Buffer.alloc(S * S * 4)
const teal = [14, 124, 116]
const set = (x, y, [r, g, b], a = 255) => {
  const i = (y * S + x) * 4
  px[i] = r
  px[i + 1] = g
  px[i + 2] = b
  px[i + 3] = a
}
const radius = 112
for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const dx = Math.max(radius - x, 0, x - (S - 1 - radius))
    const dy = Math.max(radius - y, 0, y - (S - 1 - radius))
    if (dx * dx + dy * dy <= radius * radius) set(x, y, teal)
  }
}
const bars = 9
const barW = 26
const gap = 14
const left = (S - (bars * barW + (bars - 1) * gap)) / 2
const heights = [0.32, 0.55, 0.78, 0.6, 0.95, 0.62, 0.8, 0.5, 0.3]
heights.forEach((h, i) => {
  const height = Math.round(h * 300)
  const x0 = Math.round(left + i * (barW + gap))
  const y0 = Math.round((S - height) / 2)
  for (let y = y0; y < y0 + height; y++) {
    for (let x = x0; x < x0 + barW; x++) {
      const r = barW / 2
      const cy = y < y0 + r ? y0 + r : y > y0 + height - r ? y0 + height - r : y
      const cx = x0 + r
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) set(x, y, [255, 255, 255])
    }
  }
})

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(S, 0)
ihdr.writeUInt32BE(S, 4)
ihdr[8] = 8
ihdr[9] = 6
const raw = Buffer.alloc(S * (S * 4 + 1))
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4)
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])
writeFileSync(new URL('../build/icon.png', import.meta.url), png)
console.log('build/icon.png', png.length, 'bytes')
