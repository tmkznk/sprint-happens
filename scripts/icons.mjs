import { readFileSync, writeFileSync } from "node:fs"
import { Resvg } from "@resvg/resvg-js"

const source = readFileSync("public/icon.svg", "utf8")
const framed = source
  .replace('rx="30"/>', '/><g transform="translate(16 16) scale(.75)">')
  .replace("</svg>", "</g></svg>")
for (const [file, size, svg] of [
  ["icon-192", 192, source],
  ["icon-512", 512, source],
  ["maskable-512", 512, framed],
  ["apple-touch-icon", 180, framed],
]) {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng()
  writeFileSync("public/" + file + ".png", png)
}
