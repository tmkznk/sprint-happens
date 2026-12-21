import { createRequire } from "node:module"
import { build } from "esbuild"
import { readFileSync, writeFileSync, readdirSync } from "node:fs"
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
    monitor: "Monitor",
    night: "Sunset",
  }).map(([k, name]) => [k, renderToStaticMarkup(createElement(icons[name], { "aria-hidden": true }))]),
)
const data = (type, file) => "data:" + type + ";base64," + readFileSync(file).toString("base64")
const font = () => {
  const files = readdirSync(resolve(game, "dist/assets"))
  return ["nunito", "baloo-2"]
    .map((n) =>
      ["latin", "latin-ext"]
        .map((v) => {
          const url = data(
            "font/woff2",
            resolve(
              game,
              "dist/assets",
              files.find((f) => f.startsWith(n + "-" + v + "-wght-normal-") && f.endsWith(".woff2")),
            ),
          )
          return `@font-face{font-family:"${n}";font-weight:300 900;src:url("${url}") format("woff2");${v === "latin-ext" ? "unicode-range:U+0100-024F;" : ""}}`
        })
        .join(""),
    )
    .join("")
}
export async function make(kind, out) {
  const portable = dirname(out) === resolve(game, "portable")
  const bundle = await build({
    entryPoints: [src(kind + ".js")],
    bundle: true,
    define: { ICONS: JSON.stringify(symbols), PORTABLE_TOUR: JSON.stringify(portable) },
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
  const html = readFileSync(src(kind + ".html"), "utf8")
    .replace("../Sprint%20Happens!.html", portable ? "Sprint%20Happens!.html" : "../Sprint%20Happens!.html")
    .replace("/*FONT*/", font())
    .replace(
      "</head>",
      () =>
        '<script type="text/plain" id="licencje">' +
        license.replace(/<\/script/gi, "<\\/script") +
        "</script></head>",
    )
    .replaceAll("ICON_URI", data("image/svg+xml", resolve(game, "public/icon.svg")))
    .replace("<!--APP-->", () => "<script>" + script + "</script>")
  writeFileSync(out, html)
  console.log(out + " · " + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + " MiB")
}
if (process.argv[2] === "viewer") await make("viewer", resolve(process.argv[3] || "Biura-3D.html"))
