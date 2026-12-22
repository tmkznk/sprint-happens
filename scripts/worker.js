/* Ten plik jest szablonem. Skrypt offline.mjs dodaje listę plików i numer kompilacji. */
const paths = __ASSETS__
const base = self.registration.scope
const prefix = "sprint-happens:" + base + ":"
const version = prefix + "__VERSION__"
const liveKey = new URL(".active-version", base).href
const meta = prefix + "settings"
async function current() {
  const item = await (await caches.open(meta)).match(liveKey)
  return item ? item.text() : null
}
async function select() {
  await (await caches.open(meta)).put(liveKey, new Response(version))
}
async function clean() {
  const live = await current()
  for (const name of await caches.keys()) {
    // Poprzednia gra zapisywała pliki tylko pod głównym adresem witryny.
    const obsolete =
      base === self.location.origin + "/" && /^sprint-happens-\d+\.\d+\.\d+-[0-9a-f]{8}$/.test(name)
    if (obsolete || (name.startsWith(prefix) && ![meta, live, version].includes(name))) {
      await caches.delete(name)
    }
  }
}
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const ready = await caches.open(version)
      await ready.addAll(paths.map((path) => new Request(new URL(path, base), { cache: "reload" })))
      if (!(await current())) await select()
    })(),
  ),
)
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      // Zamknięcie ostatniej karty może aktywować pracownika bez wiadomości.
      // W tym wypadku pozostaw wybraną przez gracza wersję wszystkich plików.
      await clean()
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener("message", (event) =>
  event.waitUntil(
    (async () => {
      // Przycisk „Zapisz i zaktualizuj” w poprzednim wydaniu nie używał MessageChannel.
      if (event.data?.type === "skipWaiting") {
        await select()
        return self.skipWaiting()
      }
      const reply = event.ports[0]
      if (!reply) return
      try {
        if (event.data === "ACCEPT") {
          await select()
          await self.skipWaiting()
          await clean()
        }
        const live = await current()
        const ready = !!live && !!(await (await caches.open(live)).match(new URL("index.html", base)))
        reply.postMessage({ ready, update: version !== live })
      } catch {
        reply.postMessage({ ready: false, update: false })
      }
    })(),
  ),
)
self.addEventListener("fetch", (event) => {
  const request = event.request
  if (request.method !== "GET" || !request.url.startsWith(base)) return
  const url = new URL(request.url)
  url.search = ""
  if (url.pathname.endsWith("/")) url.pathname += "index.html"
  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open((await current()) || version)
        const match = await cache.match(url.href)
        if (match) return match
      } catch {}
      return fetch(request)
    })(),
  )
})
