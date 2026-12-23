import { createHash } from "node:crypto"
import { readFileSync, writeFileSync } from "node:fs"
import { Resvg } from "@resvg/resvg-js"

const mug = readFileSync("src/ui/mug.svg", "utf8").trim()
function icon(padding, radius) {
  const size = 64 + 2 * padding
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <rect width="100%" height="100%" rx="${radius}" fill="#123548"/>
  <g transform="translate(${padding} ${padding})">
${mug}
  </g>
</svg>
`
}

const source = icon(4, 17)
// iOS i ikony maskowalne potrzebują zapasu na przycięcie przez system.
const framed = icon(16, 0)

function png(svg, size) {
  return new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng()
}

// ICO mieści kilka obrazów PNG. Każdy ma 16-bajtowy wpis z rozmiarem i pozycją w pliku.
function favicon(sizes) {
  const header = Buffer.alloc(6 + sizes.length * 16)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  const images = sizes.map((size, index) => {
    const data = png(source, size)
    const entry = 6 + index * 16
    header[entry] = header[entry + 1] = size
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(data.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += data.length
    return data
  })
  return Buffer.concat([header, ...images])
}

const assets = new Map([
  ["icon.svg", source],
  ["favicon.ico", favicon([16, 32, 48])],
  ["icon-192.png", png(source, 192)],
  ["icon-512.png", png(source, 512)],
  ["maskable-512.png", png(framed, 512)],
  ["apple-touch-icon.png", png(framed, 180)],
])
for (const [file, data] of assets) writeFileSync("public/" + file, data)

// Przeglądarka może pominąć pobranie ikony zainstalowanej PWA, gdy jej URL się nie zmienił.
// Zachowaj stały adres manifestu. Wersjonuj tylko grafiki, których treść się zmienia.
assets.set("og-image.jpg", readFileSync("public/og-image.jpg"))
for (const path of ["public/manifest.webmanifest", "index.html", "tools/podglad/viewer.html"]) {
  const original = readFileSync(path, "utf8")
  const updated = original.replace(/\/([\w.-]+)(?:\?v=[\da-f]+)?"/g, (match, file) => {
    const data = assets.get(file)
    if (!data) return match
    const version = createHash("sha256").update(data).digest("hex").slice(0, 12)
    return `/${file}?v=${version}"`
  })
  if (updated !== original) writeFileSync(path, updated)
}
