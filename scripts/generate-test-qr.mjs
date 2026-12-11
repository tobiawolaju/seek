// Generates the fixed GeoDrop Milestone 1 test QR marker.
// Keep VALUE in sync with src/features/ar/marker/marker-target.ts.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import QRCode from 'qrcode'

const VALUE = 'GEODROP_AR_TEST_001'

const rootDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const pngPath = join(rootDir, 'assets', 'geodrop-test-qr.png')
const htmlPath = join(rootDir, 'docs', 'geodrop-test-qr.html')

await QRCode.toFile(pngPath, VALUE, {
  color: { dark: '#000000', light: '#ffffff' },
  errorCorrectionLevel: 'M',
  margin: 4,
  width: 1024,
})

mkdirSync(dirname(htmlPath), { recursive: true })
writeFileSync(
  htmlPath,
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>GeoDrop test marker — ${VALUE}</title>
    <style>
      body { align-items: center; display: flex; flex-direction: column; font-family: sans-serif; margin: 40px; }
      img { height: 70vmin; width: 70vmin; }
      p { color: #333; }
      @media print { body { margin: 12mm; } }
    </style>
  </head>
  <body>
    <img alt="GeoDrop test QR marker" src="../assets/geodrop-test-qr.png" />
    <p>GeoDrop test marker — payload: <strong>${VALUE}</strong></p>
    <p>Print at a large size with the white quiet zone intact, put it on a flat surface, then point the SEEK Camera tab at it.</p>
  </body>
</html>
`,
  'utf8',
)

console.log(`Wrote ${pngPath}`)
console.log(`Wrote ${htmlPath}`)
console.log(`QR payload: ${VALUE}`)
