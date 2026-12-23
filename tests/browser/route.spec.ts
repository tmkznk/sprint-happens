import { pathToFileURL } from "node:url"
import { resolve } from "node:path"
import { isDeepStrictEqual } from "node:util"
import { expect, test, type Page } from "@playwright/test"
import { newGame, relocate } from "../../src/engine/index"
import { defaultProfile } from "../../src/engine/profile"
import type { Command, Level, Role, Session } from "../../src/engine/types"
import { B } from "../../src/data/balance"
import { contracts, people, stories } from "../../src/data/copy"
import { itemNames } from "../../src/data/labels"
import { Player } from "../player"
import { bankrupt, readSave } from "./fixtures"
import { button, getStarted, atRest, projection, assertFits, shot } from "./play"

type Step =
  { clock: number } | { cmd: Command; title?: string; check?: Session; day: number; chapter: number }
const seed = 123
const localFile = process.env.PW_PORTABLE === "1"
const mode = localFile ? "1" : process.env.BOARD_ONLY
const address = localFile ? pathToFileURL(resolve("portable/Sprint Happens!.html")).href : "./"

/** Nagraj wybory bota. Przeglądarka dostanie jedynie kliknięcia i upływ
 * czasu, bez wstrzykiwania zapisów, zmian pieniędzy ani wewnętrznych API. */
class Recording extends Player {
  route: Step[] = []
  act(cmd: Command) {
    const ref =
      cmd.type === "deliver" ? cmd.id : cmd.type === "goal" || cmd.type === "assign" ? cmd.project : null
    const project = this.g.projects.find((p) => p.id === ref)
    super.act(cmd)
    this.route.push({
      cmd,
      title: project && contracts[project.template].name,
      check: cmd.type === "settle" ? this.s : undefined,
      day: this.g.day,
      chapter: this.g.chapter,
    })
  }
  play(ticks: number) {
    if (!this.s.speed) this.act({ type: "speed", speed: 4 })
    const elapsed = (ticks * B.stepMs) / this.s.speed
    super.play(ticks)
    const previous = this.route.at(-1)
    if (previous && "clock" in previous) previous.clock += elapsed
    else this.route.push({ clock: elapsed })
  }
  add(role: Role, level: Level = "senior") {
    const before = this.g.staff.length
    super.add(role, level)
    if (this.g.staff.length > before)
      this.route.push({
        cmd: { type: "hire", id: this.g.staff.at(-1)!.id },
        day: this.g.day,
        chapter: this.g.chapter,
      })
  }
}

async function prepareClock(page: Page) {
  // Ten sam seed w kodzie startowym strony i w teście. Stały czas kalendarza
  // nie zmienia szybkości gry, bo symulacja korzysta z czasu klatek.
  await page.clock.setFixedTime(new Date(2 ** 32 * 417 + seed))
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window)
    const pending = new Map<number, FrameRequestCallback>()
    let next = 0,
      now = 100_000_000
    function step(elapsed: number) {
      now += elapsed
      const entries = [...pending]
      for (const [id, cb] of entries) if (pending.delete(id)) cb(now)
    }
    window.requestAnimationFrame = (cb) => {
      pending.set(++next, cb)
      return next
    }
    window.cancelAnimationFrame = (id) => {
      pending.delete(id)
    }
    request(function redraw() {
      step(0)
      request(redraw)
    })
    Object.assign(window, {
      async advanceFrames(ms: number) {
        let frames = 0
        step(0)
        while (ms > 0) {
          const dt = Math.min(250, ms)
          step(dt)
          ms -= dt
          if (++frames % 30 === 0) await new Promise<number>(request)
        }
      },
    })
  })
}

async function verifyDay(page: Page, expected: Session) {
  const loaded = await readSave(page, "current")
  if (!loaded) throw Error("Nieodczytywalny zapis po rozliczeniu")
  for (const key of Object.keys(expected.game) as (keyof Session["game"])[]) {
    if (!isDeepStrictEqual(loaded.session.game[key], expected.game[key])) {
      const short = (value: unknown) => JSON.stringify(value).slice(0, 320)
      throw Error(
        "Inny stan po rozliczeniu, pole " +
          key +
          ". Przeglądarka " +
          short(loaded.session.game[key]) +
          ". Silnik " +
          short(expected.game[key]),
      )
    }
  }
  expect(loaded.session.preferred).toBe(expected.preferred)
  expect(loaded.session.speed).toBe(0)
  expect(loaded.story).toBeNull()
  expect(loaded.delivery).toBeNull()
}

// W tej ścieżce wszystkie decyzje podejmujemy z planszy. Arkusze z pełnymi
// listami pozostają zamknięte, a wybory i raporty muszą zgadzać się z silnikiem.
async function installSheetCounter(page: Page) {
  await page.evaluate(() => {
    document.documentElement.dataset.panels = "0"
    new MutationObserver((records) => {
      for (const entry of records)
        for (const child of entry.addedNodes) {
          if (child instanceof Element && (child.matches(".sheet") || child.querySelector(".sheet"))) {
            document.documentElement.dataset.panels = "1"
          }
        }
    }).observe(document.body, { childList: true, subtree: true })
  })
}
/** Pełna kampania na urządzeniu bez połączenia. Na każdym przerywniku
 * otwieramy dokument od nowa i sprawdzamy zapis oraz następną ilustrację. */
async function reopenStory(page: Page, index: number) {
  const dialog = page.getByRole("dialog", { name: stories[index].title })
  await expect(dialog).toBeVisible()
  await expect(page.locator("html")).toHaveAttribute("data-panels", "0")
  if (!index && !localFile) {
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.context().setOffline(true)
  }
  await page.reload()
  await button(page, "Kontynuuj").click()
  await expect(dialog).toBeVisible()
  await installSheetCounter(page)
  const width = await dialog.locator(".story-art img").evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    return img.naturalWidth
  })
  expect(width).toBeGreaterThan(300)
  if (process.env.BOT_LOG) console.log("Wczytano offline · " + stories[index].title)
}
async function fromOffice(page: Page, step: Extract<Step, { cmd: Command }>) {
  const { cmd: c, chapter, title } = step
  const press = (name: string) => button(page, name).tap()
  const toggle = page.locator(".crew-toggle")
  const crew = async (visible: boolean) => {
    if ((await toggle.count()) && (await toggle.getAttribute("aria-pressed")) !== String(visible))
      await toggle.tap()
  }
  async function project() {
    const label = page.locator(".rail-main strong")
    for (let i = 0; i < 3 && (await label.textContent()) !== title; i++) await press("Następny projekt")
    await expect(label).toHaveText(title!)
  }
  async function chooseRole(role: Role) {
    await crew(true)
    await page.locator(".crew-recruit").tap()
    await page.locator(".role-menu .role-" + role).tap()
  }
  switch (c.type) {
    case "accept": {
      await crew(false)
      if (!chapter) await press("Zobacz zlecenie")
      else await press("Zobacz zlecenia na tablicy")
      const label = page.locator(".quick-board h3")
      const name = contracts[c.id].name
      for (let i = 0; i < 3 && (await label.textContent()) !== name; i++) await press("Następne zlecenie")
      await expect(label).toHaveText(name)
      await press("Przyjmij zlecenie")
      return true
    }
    case "hire": {
      if (!chapter) {
        await press("Poznaj kandydata")
        await press("Zatrudnij")
        return true
      }
      const info = people[c.id]
      if (!(await toggle.count())) await page.locator(".scope-strip .role-" + info.role).tap()
      else await chooseRole(info.role)
      await page.locator(".pick").filter({ hasText: info.name }).locator(".button").tap()
      if (await page.locator(".person-bar").count())
        await page.locator('.person-bar [aria-label="Zamknij"]').tap()
      return true
    }
    case "assign": {
      if (!chapter) {
        if (!(await page.locator(".person-bar").count())) await press("Otwórz zespół")
        await page.locator(".person-bar .assign").tap()
        return true
      }
      const info = people[c.id]
      await project()
      await crew(true)
      // Zatrudnienie z paska jest połączone z przydziałem, jeśli rola pasuje.
      // W przeciwnym razie przenosimy osobę z krótkiej listy.
      const badge = page.locator('.work-tag[data-anchor="person' + c.id + '"]')
      if (!(await badge.getAttribute("class"))?.includes("member")) {
        await chooseRole(info.role)
        await page.locator(".staff-choice").filter({ hasText: info.name }).tap()
      }
      await expect(badge).toHaveClass(/member/)
      return true
    }
    case "place": {
      const p = c.placement
      if (!chapter) await press("Urządź biuro")
      else if (p.storage !== undefined) {
        if (!(await page.locator(".placing").count())) await press("Rozstaw")
      } else {
        await crew(false)
        await press("Pokaż całe biuro")
        await atRest(page)
        const cast = await projection(page, chapter === 1 ? 1 : 2)
        const point = chapter === 1 ? cast(12, 0, 13) : cast(18, 0, 14)
        await page.touchscreen.tap(point.x, point.y)
        await press("Ustaw tutaj · " + itemNames[p.kind])
        await press("Znajdź miejsce")
      }
      await page.locator(".placing .green").tap()
      return true
    }
    case "deliver": {
      await project()
      await page.locator(".rail .green").tap()
      await page.getByRole("dialog").getByRole("button", { name: "Oddaj projekt", exact: true }).tap()
      await press("Dalej")
      await expect(page.getByRole("dialog", { name: "Raport z projektu" })).toHaveCount(0)
      return true
    }
  }
  return false
}

async function perform(page: Page, step: Step, boardOnly: boolean) {
  if ("clock" in step) {
    await page.evaluate(
      (ms) => (window as Window & { advanceFrames?: (n: number) => void }).advanceFrames!(ms),
      step.clock,
    )
    return
  }
  if (boardOnly && (await fromOffice(page, step))) {
    await expect(page.locator("html")).toHaveAttribute("data-panels", "0")
    await expect(page.locator(".storage-alert")).toHaveCount(0)
    return
  }
  const { cmd: c, check, title, chapter } = step
  const press = (name: string) => button(page, name).click()
  const modal = page.getByRole("dialog")
  switch (c.type) {
    case "speed":
      await press(c.speed ? "Tempo " + c.speed + "×" : "Pauza")
      break
    case "accept": {
      await press("Projekty")
      await page.locator('.sheet [data-guide="offers"]').click()
      const name = contracts[c.id].name
      await page
        .locator(".offer")
        .filter({ has: page.getByText(name, { exact: true }) })
        .locator(".button")
        .click()
      break
    }
    case "assign": {
      await press("Zespół")
      const person = page
        .locator(".employee")
        .filter({ has: page.getByText(people[c.id].name, { exact: true }) })
      const direct = person.locator(".assign")
      if (await direct.count()) await direct.click()
      else await person.locator('[aria-label^="Projekt ·"]').selectOption(String(c.project ?? ""))
      break
    }
    case "hire": {
      await press("Zespół")
      await page.locator('[data-guide="recruit"]').click()
      await page
        .locator(".candidate")
        .filter({ has: page.getByText(people[c.id].name, { exact: true }) })
        .locator(".button")
        .click()
      if (chapter) await page.locator('.person-bar [aria-label="Zamknij"]').click()
      break
    }
    case "place": {
      const p = c.placement
      if (p.storage !== undefined) {
        if (!(await page.locator(".placing").count())) await press("Rozstaw")
      } else {
        await press("Urządź")
        await page
          .locator(".shop-item")
          .filter({ has: page.getByText(itemNames[p.kind], { exact: true }) })
          .locator(".button")
          .click()
      }
      await page.locator(".placing .green").click()
      break
    }
    case "deliver": {
      await press("Projekty")
      await page
        .locator(".project")
        .filter({ has: page.getByText(title!, { exact: true }) })
        .locator('[data-guide="deliver"]')
        .click()
      await modal.getByRole("button", { name: "Oddaj projekt", exact: true }).click()
      await press("Dalej")
      await expect(page.getByRole("dialog", { name: "Raport z projektu" })).toHaveCount(0)
      break
    }
    case "event":
      await page.locator(".event-modal .choice").nth(c.option).click()
      break
    case "goal":
      if (c.project === null) await press("Bez celu")
      else await modal.locator(".choice").filter({ hasText: title! }).click()
      break
    case "retro":
      await press("Pomiń")
      break
    case "settle":
      await press("Rozlicz dzień")
      await expect(modal).toBeVisible()
      await verifyDay(page, check!)
      break
    case "nextDay":
      await press("Następny dzień")
      break
    default:
      throw Error("Nierozpoznana akcja w partii wzorcowej")
  }
  await expect(page.locator(".storage-alert")).toHaveCount(0)
  if (await page.locator(".toast.error").count()) throw Error(await page.locator(".toast.error").innerText())
}

async function replay(page: Page, b: Recording, boardOnly: boolean) {
  let day = 0
  for (const step of b.route) {
    if (!("clock" in step)) day = step.day
    try {
      await perform(page, step, boardOnly)
    } catch (error) {
      const what = "clock" in step ? "klatki " + step.clock : JSON.stringify(step.cmd)
      throw Error("Dzień " + day + " · " + what + "\n" + String(error))
    }
    if (!("clock" in step) && step.check && process.env.BOT_LOG)
      console.log(
        "Rozdział " + step.chapter + " · dzień " + step.day + " · stan w przeglądarce zgodny z silnikiem",
      )
  }
}

async function finishGarage(page: Page, boardOnly: boolean) {
  await button(page, "Do garażu").click()
  await expect(page.locator("canvas")).toHaveAttribute("data-mode", "3d")
  const prologue = new Recording(newGame(seed, 0))
  prologue.g.profile = defaultProfile
  prologue.finishPrologue()
  await replay(page, prologue, boardOnly)
  await button(page, "Zakończ prolog").click()
  return relocate(prologue.s)!
}

test("Ponów rozdział 1 po bankructwie i zamknięciu gry, także przy drugiej próbie", async ({
  page,
  context,
}) => {
  test.setTimeout(150_000)
  await prepareClock(page)
  if (localFile) await context.setOffline(true)
  await getStarted(page, address)
  const start = await finishGarage(page, false)
  await button(page, "Do biura").click()
  const move = new Recording(start)
  move.unpack()
  await replay(page, move, false)
  await button(page, "Menu").click()
  await button(page, "Edytuj profil").click()
  const profile = { ...defaultProfile, name: "Tomek", company: "Kod z garażu" }
  await page.getByLabel("Imię", { exact: true }).fill(profile.name)
  await page.getByLabel("Nazwa firmy", { exact: true }).fill(profile.company)
  await button(page, "Zapisz zmiany").click()
  const edited = (s: Session) => ({ ...s, game: { ...s.game, profile } })
  const expected = { session: edited(start), story: null, delivery: null }
  const attempt = new Recording(edited(move.s))
  bankrupt(attempt)
  await replay(page, attempt, false)
  await expect(button(page, "Ponów rozdział 1")).toBeVisible()
  await assertFits(page)
  await shot(page, "retry-small-office")
  await page.close()

  const reopened = await context.newPage()
  await prepareClock(reopened)
  await reopened.goto(address)
  await button(reopened, "Kontynuuj").click()
  for (let i = 0; i < 2; i++) {
    await expect(reopened.getByRole("dialog", { name: "Bankructwo" })).toBeVisible()
    expect(await readSave(reopened, "chapterStart")).toEqual(expected)
    await button(reopened, "Ponów rozdział 1").click()
    await expect(reopened.locator(".unpack")).toContainText("Do ustawienia · 3")
    await expect(reopened.locator(".day-number")).toHaveText("Dzień 1")
    await expect(reopened.locator(".time-face strong")).toHaveText("9:00")
    await expect(reopened.locator(".wallet")).toContainText("15 000 zł")
    expect(await readSave(reopened, "current")).toEqual(expected)
    if (i === 0) {
      await replay(reopened, move, false)
      await replay(reopened, attempt, false)
    }
  }
  await reopened.reload()
  await button(reopened, "Kontynuuj").click()
  await button(reopened, "Zespół").click()
  await expect(reopened.locator(".employee h3")).toHaveText(["Tomek", "Paweł Schematowski"])
  await button(reopened, "Menu").click()
  await button(reopened, "Wróć do menu głównego").click()
  await button(reopened, "Nowa gra").click()
  await button(reopened, "Załóż firmę").click()
  await reopened.getByRole("dialog").getByRole("button", { name: "Nowa gra" }).click()
  await button(reopened, "Do garażu").click()
  expect(await readSave(reopened, "chapterStart")).toBeNull()
})

for (const boardOnly of mode === "1" ? [true] : mode === "0" ? [false] : [false, true]) {
  const offline = localFile || (boardOnly && process.env.PW_OFFLINE === "1")
  const name = boardOnly
    ? "3D · dotyk i skróty z biura bez otwierania zakładek" +
      (localFile ? " · samodzielny HTML" : offline ? " · offline" : "")
    : "3D · zarządzanie w zakładkach"
  test("Od pierwszego uruchomienia do epilogu, zgodność każdego dnia · " + name, async ({ page }) => {
    test.setTimeout(1_200_000)
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await prepareClock(page)
    if (localFile) {
      page.on("request", (request) => {
        if (/^https?:/.test(request.url())) errors.push("Połączenie z siecią " + request.url())
      })
      await page.context().setOffline(true)
    }
    await getStarted(page, address)
    if (boardOnly) await installSheetCounter(page)
    if (offline) await reopenStory(page, 0)
    const first = new Recording(await finishGarage(page, boardOnly))
    if (offline) await reopenStory(page, 1)
    await button(page, "Do biura").click()
    expect(await readSave(page, "chapterStart")).toEqual({ session: first.s, story: null, delivery: null })
    first.unpack()
    first.chapter()
    expect(first.g.result).toBe("won")
    await replay(page, first, boardOnly)
    await button(page, "Dalej: rozdział 2").click()
    if (offline) await reopenStory(page, 2)
    await button(page, "Przeprowadzka").click()
    const second = new Recording(relocate(first.s)!)
    expect(await readSave(page, "chapterStart")).toEqual({ session: second.s, story: null, delivery: null })
    second.setupLarge()
    second.chapter()
    expect(second.g.result).toBe("won")
    await replay(page, second, boardOnly)
    await expect(page.getByRole("dialog")).toContainText("w " + second.g.day + " dni.")
    await button(page, "Epilog").click()
    if (offline) await reopenStory(page, 3)
    await button(page, "Zakończ").click()
    await expect(button(page, "Przeczytaj epilog jeszcze raz")).toBeVisible()
    await expect(page.locator("canvas")).toHaveAttribute("data-mode", "3d")
    if (boardOnly) await expect(page.locator("html")).toHaveAttribute("data-panels", "0")
    expect(errors).toEqual([])
  })
}
