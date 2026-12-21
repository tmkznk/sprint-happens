import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const dependencies = [
  "react",
  "react-dom",
  "scheduler",
  "three",
  "lucide-react",
  "zod",
  "@fontsource-variable/baloo-2",
  "@fontsource-variable/nunito",
]
const notes = dependencies.map((name) => {
  const dir = join("node_modules", name)
  const { version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"))
  const text = readFileSync(join(dir, "LICENSE"), "utf8").trim()
  return name + " " + version + "\n\n" + text
})
writeFileSync(
  "LICENCJE.txt",
  "Sprint Happens!\nLicencje bibliotek, ikon i krojów pisma\n\n" +
    notes.join("\n\n" + "─".repeat(38) + "\n\n") +
    "\n",
)
