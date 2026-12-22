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
writeFileSync("public/icon.svg", source)
for (const [file, size, svg] of [
  ["icon-192", 192, source],
  ["icon-512", 512, source],
  ["maskable-512", 512, framed],
  ["apple-touch-icon", 180, framed],
]) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng()
  writeFileSync("public/" + file + ".png", png)
}
