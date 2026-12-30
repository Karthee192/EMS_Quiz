// Writes a numbered placeholder PNG for every image in the manifest that isn't on disk yet.
// Existing files are never touched, so this is safe to run after real images are added.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { crc32, deflateSync } from 'node:zlib'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { questions } = JSON.parse(readFileSync(join(root, 'src/data/manifest.json'), 'utf8'))

const WIDTH = 1600
const HEIGHT = 900
const MARK = 'EMS-QUIZ-PLACEHOLDER' // Read back by src/questions/checkImages.ts.

// 5x7 bitmap letters, one number per row.
const GLYPHS = {
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12], A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17], ' ': [0, 0, 0, 0, 0, 0, 0],
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}

function placeholderPng(label) {
  const stride = WIDTH + 1 // Each row starts with a filter byte, left at 0.
  const pixels = Buffer.alloc(stride * HEIGHT, 255)
  const fill = (x, y, w, h, shade) => {
    for (let row = y; row < y + h; row++) pixels.fill(shade, row * stride + 1 + x, row * stride + 1 + x + w)
  }
  for (let y = 0; y < HEIGHT; y++) pixels[y * stride] = 0

  fill(40, 40, WIDTH - 80, HEIGHT - 80, 170)
  fill(46, 46, WIDTH - 92, HEIGHT - 92, 255)

  const columns = label.length * 6 - 1
  const cell = Math.floor(Math.min((WIDTH - 300) / columns, 40))
  const left = Math.round((WIDTH - columns * cell) / 2)
  const top = Math.round((HEIGHT - 7 * cell) / 2)
  ;[...label].forEach((char, i) => {
    const glyph = GLYPHS[char] ?? GLYPHS[' ']
    glyph.forEach((bits, row) => {
      for (let col = 0; col < 5; col++) {
        if (bits & (16 >> col)) fill(left + (i * 6 + col) * cell, top + row * cell, cell, cell, 60)
      }
    })
  })

  const header = Buffer.alloc(13)
  header.writeUInt32BE(WIDTH, 0)
  header.writeUInt32BE(HEIGHT, 4)
  header[8] = 8 // Bits per pixel; colour type 0 (greyscale) follows.
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('tEXt', Buffer.from(`Comment\0${MARK}`, 'latin1')),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

let written = 0
let kept = 0
for (const q of questions) {
  for (const [path, label] of [[q.imagePath, q.id], [q.answerImagePath, `${q.id} A`]]) {
    if (!path) continue
    const file = join(root, 'public', path)
    if (existsSync(file)) {
      kept++
      continue
    }
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, placeholderPng(label))
    written++
  }
}
console.log(`Wrote ${written} placeholder(s), left ${kept} existing file(s) alone.`)
