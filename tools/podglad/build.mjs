import { createRequire } from "node:module"
import { build } from "esbuild"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
const folder = dirname(fileURLToPath(import.meta.url))
const game = process.cwd()
const src = (path) => resolve(folder, path)
const mod = createRequire(resolve(game, "package.json"))
const { createElement } = mod("react")
const { renderToStaticMarkup } = mod("react-dom/server")
const icons = mod("lucide-react")
const symbols = Object.fromEntries(
  Object.entries({
    plus: "Plus",
    minus: "Minus",
    hide: "EyeOff",
    grid: "Grid2X2",
    focus: "Focus",
    hand: "Hand",
    sun: "Sun",
    home: "Building2",
    coffee: "Coffee",
    team: "UsersRound",
    spin: "Rotate3D",
    aperture: "Aperture",
    pause: "Pause",
    play: "Play",
    arrow: "ArrowUpRight",
    drill: "Drill",
    clock: "Clock3",
    kanban: "Columns3",
    toilet: "Toilet",
    night: "Sunset",
  }).map(([k, name]) => [k, renderToStaticMarkup(createElement(icons[name], { "aria-hidden": true }))]),
)
const data = (type, file) => "data:" + type + ";base64," + readFileSync(file).toString("base64")
const font = () =>
  ["nunito", "baloo-2"]
    .map((n) =>
      ["latin", "latin-ext"]
        .map((v) => {
          const url = data(
            "font/woff2",
            mod.resolve(`@fontsource-variable/${n}/files/${n}-${v}-wght-normal.woff2`),
          )
          return `@font-face{font-family:"${n}";font-weight:300 900;src:url("${url}") format("woff2");${v === "latin-ext" ? "unicode-range:U+0100-024F;" : ""}}`
        })
        .join(""),
    )
    .join("")

export async function renderTour(portable = false) {
  const bundle = await build({
    entryPoints: [src("viewer.js")],
    bundle: true,
    define: { ICONS: JSON.stringify(symbols) },
    format: "iife",
    write: false,
    target: "es2022",
    minify: true,
    legalComments: "inline",
    alias: { game },
    nodePaths: [resolve(game, "node_modules")],
  })
  const license = readFileSync(resolve(game, "LICENCJE.txt"), "utf8")
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")
  const template = readFileSync(src("viewer.html"), "utf8")
  // Wersja jednoplikowa korzysta wyłącznie z osadzonej ikony SVG.
  return (portable ? template.replace(/\s*<link [^>]+href="\.\.\/[^>]+>/g, "") : template)
    .replace(/\s*<script id="source-entry">[\s\S]*?<\/script>/, "")
    .replace("GAME_URL", portable ? "Sprint%20Happens!.html" : "../")
    .replace("/*FONT*/", font())
    .replace(
      "</head>",
      () =>
        '<script type="text/plain" id="licencje">' +
        license.replace(/<\/script/gi, "<\\/script") +
        "</script></head>",
    )
    .replaceAll("ICON_URI", data("image/svg+xml", resolve(game, "public/icon.svg")))
    .replace("SPEED_LINES_URI", data("image/svg+xml", resolve(game, "src/ui/speed-lines.svg")))
    .replace("<!--APP-->", () => "<script>" + script + "</script>")
}

if (process.argv[2] === "viewer") {
  const out = resolve(process.argv[3] || "Biura-3D.html")
  const html = await renderTour(true)
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, html)
  console.log(out + " · " + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + " MiB")
}
