import { copyFileSync, readFileSync, readdirSync, writeFileSync, statSync } from "node:fs"
import { createHash } from "node:crypto"

function files(prefix = "") {
  return readdirSync("dist/" + prefix)
    .sort()
    .flatMap((name) => {
      const path = prefix + name
      return statSync("dist/" + path).isDirectory() ? files(path + "/") : path === "sw.js" ? [] : [path]
    })
}
copyFileSync("LICENCJE.txt", "dist/LICENCJE.txt")
const assets = files().filter((path) => !["robots.txt", "sitemap.xml"].includes(path))
const source = readFileSync("scripts/worker.js", "utf8")
const hash = createHash("sha256").update(source)
let total = 0
for (const path of assets) {
  const data = readFileSync("dist/" + path)
  total += data.length
  hash.update(path).update(data)
}
const version = hash.digest("hex").slice(0, 16)
writeFileSync(
  "dist/sw.js",
  source.replace("__ASSETS__", JSON.stringify(assets)).replace("__VERSION__", version),
)
console.log(
  "Pakiet offline · " + assets.length + " plików · " + (total / 1024 / 1024).toFixed(2) + " MiB · " + version,
)
