import { build } from "esbuild"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { dirname, extname, resolve } from "node:path"

const dir = resolve("dist")
const raw = readFileSync(resolve(dir, "index.html"), "utf8")
const jsFile = raw.match(/<script[^>]+src="([^"]+\.js)"/)[1]
const cssFile = resolve(dir, raw.match(/<link[^>]+href="([^"]+\.css)"/)[1])
const css = readFileSync(cssFile, "utf8")
const type = { ".woff2": "font/woff2", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png" }
function data(path) {
  const mime = type[extname(path)]
  if (!mime) throw new Error("Nieznany typ danych " + path)
  return "data:" + mime + ";base64," + readFileSync(path).toString("base64")
}
const result = await build({
  entryPoints: [resolve(dir, jsFile)],
  bundle: true,
  format: "iife",
  write: false,
  target: "es2022",
  minify: true,
  legalComments: "inline",
  charset: "utf8",
})
const script = result.outputFiles[0].text
  .replace(/"\.\/([a-z0-9-]+\.jpg)"/g, (_, name) => JSON.stringify(data(resolve(dir, name))))
  .replace(/<\/script/gi, "<\\/script")
const styles = css.replace(
  /url\(["']?(\.\.?\/[^"')]+)["']?\)/g,
  (_, path) => "url(" + data(resolve(dirname(cssFile), path)) + ")",
)
const html = raw
  .replace(/\s*<link[^>]+>/g, "")
  .replace(/\s*<script[^>]+><\/script>/g, "")
  .replace(
    "</head>",
    () =>
      '<link rel="icon" href="' + data(resolve(dir, "icon.svg")) + '"><style>' + styles + "</style></head>",
  )
  .replace("</body>", () => "<script>" + script + "</script></body>")
if (/(href|src)="\.\/|\.\/\w+.jpg/.test(html)) throw new Error("Zewnętrzne pliki w wersji przenośnej")
mkdirSync("portable", { recursive: true })
const name = "portable/Sprint Happens!.html"
writeFileSync(name, html)
console.log(name + " · " + (Buffer.byteLength(html) / 1024 / 1024).toFixed(2) + " MiB")

// Ten sam pakiet działa jako samodzielny edytor, także bez serwera i bez sieci.
const editor = "portable/Edytor-biur.html"
writeFileSync(
  editor,
  html.replace("</head>", '<script>if(!location.hash)location.hash="edytor"</script></head>'),
)
console.log(editor)
