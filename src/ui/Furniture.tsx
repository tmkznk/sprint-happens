import { useState } from "react"
import {
  Armchair,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Boxes,
  Check,
  ChevronRight,
  Coffee,
  Flower2,
  Monitor,
  Move,
  RotateCw,
  Table2,
  Tag,
  UserPlus,
  X,
} from "lucide-react"
import { furnitureSpec } from "../data/balance"
import { locks, refusals, tips } from "../data/copy"
import { personFor } from "../engine/profile"
import { coffeePitch, itemNames } from "../data/labels"
import { findPlacement, placementError, resale } from "../engine/grid"
import { owner } from "../engine/staff"
import type { Cell, Furniture, Item, Rotation } from "../engine/types"
import { Avatar, Close, CoffeeLink, Empty, IconButton, Segments } from "./atoms"
import { money } from "./format"
import { SprintStatus } from "./Scrum"
import { useUI } from "./state"

const items: Item[] = ["desk", "couch", "coffee", "plant", "table"]
const icons = { desk: Monitor, couch: Armchair, coffee: Coffee, plant: Flower2, table: Table2 }
function ItemIcon({ kind }: { kind: Item }) {
  const Icon = icons[kind]
  return (
    <div className={"item-icon " + kind}>
      <Icon />
    </div>
  )
}
function useSale() {
  const { g, confirm, send, toast, close } = useUI()
  return (f: Furniture, storage = false) => {
    const using = !!owner(g, f.id) || g.staff.some((a) => a.item === f.id || a.queue?.item === f.id)
    const active = g.meeting?.table === f.id || (f.kind === "table" && !!g.sprint)
    const action = () => {
      if (g.phase === "work" && !storage && !send({ type: "speed", speed: 0 })) return
      if (send({ type: "sell", id: f.id, storage })) {
        if (!storage) close()
        toast("Sprzedano za " + money(resale(f)) + ".")
      }
    }
    if (using || storage || active)
      confirm({
        title: "Sprzedać mebel?",
        label: "Sprzedaj za " + money(resale(f)),
        danger: true,
        action,
        body: (
          <>
            {itemNames[f.kind]} · {storage ? "magazyn" : "biuro"}.{" "}
            {using ? "Korzystanie z mebla zostanie przerwane. " : ""}
            {owner(g, f.id) ? "Pracownik straci biurko i zachowa przydział." : ""}
            {active && g.furniture.filter((v) => v.kind === "table").length === 1 && !storage
              ? "Utrata stołu przerwie sprint."
              : ""}
          </>
        ),
      })
    else action()
  }
}

const shortName: Record<Item, string> = {
  desk: "Biurko",
  couch: "Kanapa",
  coffee: "Ekspres",
  plant: "Roślina",
  table: "Stół",
}
export function FurnishHere({ cell }: { cell: Cell }) {
  const { g, begin, close, open } = useUI()
  return (
    <section aria-label="Urządź tutaj" className="float-card floor-shop">
      <div className="row">
        <h3 className="grow">Urządź tutaj</h3>
        {g.storage.length > 0 && <UnpackMore />}
        <button className="link" onClick={() => open("shop")}>
          {g.storage.length ? "Magazyn" : "Sklep"}
          <ChevronRight size={16} />
        </button>
        <Close onClick={close} />
      </div>
      <div className="floor-items">
        {items
          .filter((kind) => kind !== "table" || g.chapter === 2)
          .map((kind) => {
            const Icon = icons[kind]
            const stored = g.storage.find((f) => f.kind === kind)
            const price = furnitureSpec[kind].price
            return (
              <button
                key={kind}
                aria-label={"Ustaw tutaj · " + itemNames[kind]}
                disabled={!stored && price > g.cash}
                onClick={() => begin({ kind, storage: stored?.id }, false, cell)}
              >
                <Icon />
                <strong>{shortName[kind]}</strong>
                <span>{stored ? "Magazyn" : money(price)}</span>
              </button>
            )
          })}
      </div>
      {g.cash < 0 && <div className="subtle">Przy ujemnym saldzie możesz użyć mebli z magazynu.</div>}
    </section>
  )
}

function UnpackMore() {
  const { g, begin } = useUI()
  const first = g.storage[0]
  if (!first) return null
  return (
    <button className="link unpack-more" onClick={() => begin({ kind: first.kind, storage: first.id }, true)}>
      <Boxes size={16} /> Rozstaw · {g.storage.length}
    </button>
  )
}

export function Store() {
  const { g, begin, toast } = useUI()
  const [mode, setMode] = useState<"shop" | "storage">(g.storage.length ? "storage" : "shop")
  const sell = useSale()
  const available = items.filter((k) => (g.chapter === 0 ? k === "desk" : g.chapter === 2 || k !== "table"))
  return (
    <>
      {g.chapter === 2 && (
        <Segments
          active={mode}
          onSelect={setMode}
          items={[
            ["shop", "Sklep"],
            ["storage", "Magazyn " + g.storage.length],
          ]}
        />
      )}
      {mode === "storage" && <UnpackMore />}
      {!!g.chapter && (
        <p className="subtle">Możesz też dotknąć wolnego pola w biurze, żeby ustawić tam mebel.</p>
      )}
      <div className="cards">
        {mode === "shop" ? (
          available.map((kind) => {
            const f = furnitureSpec[kind]
            return (
              <article className="card shop-item" key={kind}>
                <div className="row">
                  <ItemIcon kind={kind} />
                  <div className="grow">
                    <h3>{itemNames[kind]}</h3>
                    <span>
                      {f.w} × {f.h} · <strong>{money(f.price)}</strong>
                    </span>
                  </div>
                  <button
                    disabled={g.cash < f.price}
                    data-guide={kind === "desk" ? "buy" : undefined}
                    className="button yellow"
                    onClick={() => begin({ kind })}
                  >
                    Wybierz
                  </button>
                </div>
                <p className="subtle">{tips.furniture[items.indexOf(kind)]}</p>
              </article>
            )
          })
        ) : g.storage.length ? (
          g.storage.map((f) => (
            <article className="card" key={f.id}>
              <div className="row">
                <ItemIcon kind={f.kind} />
                <div>
                  <h3>
                    {itemNames[f.kind]} #{f.id}
                  </h3>
                  <span>Ustawienie bez opłat</span>
                </div>
              </div>
              <div className="split">
                <button className="text-action bad" onClick={() => sell(f, true)}>
                  <Tag />
                  Sprzedaj · {money(resale(f))}
                </button>
                <button className="button yellow" onClick={() => begin({ kind: f.kind, storage: f.id })}>
                  Wybierz
                </button>
              </div>
            </article>
          ))
        ) : (
          <Empty icon={<Boxes />} heading="Magazyn jest pusty" />
        )}
        {!g.chapter && (
          <button className="link" onClick={() => toast(locks["Inne meble w kroku 4"])}>
            Inne meble <ChevronRight size={16} />
          </button>
        )}
      </div>
    </>
  )
}

export function FurnitureDetails({ f }: { f: Furniture }) {
  const { g, shortlist, select, close, begin, send } = useUI()
  const e = owner(g, f.id),
    sell = useSale()
  const active = g.phase === "work"
  return (
    <div className="float-card detail">
      <div className="row">
        <ItemIcon kind={f.kind} />
        <div className="grow">
          <h3>
            {itemNames[f.kind]} #{f.id}
          </h3>
          <span className="subtle">
            {f.kind === "desk"
              ? e
                ? "Właściciel · " + personFor(g, e.id).name
                : "Wolne biurko"
              : tips.furniture[items.indexOf(f.kind)]}
          </span>
        </div>
        <Close onClick={close} />
      </div>
      {f.kind === "desk" &&
        (e ? (
          <button className="jump" disabled={e.cell === null} onClick={() => select(e.id)}>
            <Avatar person={personFor(g, e.id)} size={29} />
            <span>{personFor(g, e.id).name}</span>
            <ChevronRight />
          </button>
        ) : (
          <div className="row">
            <button
              className="button yellow grow"
              disabled={!active}
              onClick={() => shortlist(undefined, f.id)}
            >
              <UserPlus /> Zatrudnij
            </button>
            {g.staff.length > 0 && (
              <select
                aria-label="Przydziel biurko"
                value=""
                disabled={!active}
                onChange={(ev) => {
                  const id = Number(ev.target.value)
                  if (send({ type: "desk", id, desk: f.id })) select(id)
                }}
              >
                <option disabled value="">
                  Przydziel…
                </option>
                {g.staff.map((a) => (
                  <option key={a.id} value={a.id}>
                    {personFor(g, a.id).name}
                    {a.desk ? " · #" + a.desk : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        ))}
      {f.kind === "table" && <SprintStatus />}
      {f.kind === "coffee" && (
        <>
          {g.broken && <span className="bad">{refusals.coffeeBroken}</span>}
          <p className="subtle">{coffeePitch}</p>
          <CoffeeLink />
        </>
      )}
      <div className="split">
        <button
          className="button ghost"
          disabled={!active}
          onClick={() => begin({ kind: f.kind, move: f.id })}
        >
          <Move /> Przenieś
        </button>
        {g.chapter > 0 && (
          <button className="text-action bad" disabled={!active} onClick={() => sell(f)}>
            <Tag /> Sprzedaj · {money(resale(f))}
          </button>
        )}
      </div>
    </div>
  )
}

export function Placing() {
  const { g, send, placement: p, setPlacement, close, toast, scene, packing } = useUI()
  if (!p) return null
  const error = placementError(g, p)
  const move = (dx: number, dy: number) => {
    const updated = { ...p, x: p.x + dx, y: p.y + dy }
    setPlacement(updated)
    scene.current?.showItem(updated)
  }
  const action =
    p.move !== undefined
      ? "Zatwierdź"
      : p.storage !== undefined
        ? "Ustaw"
        : "Kup · " + money(furnitureSpec[p.kind].price)
  return (
    <div className="float-card placing">
      <div className="row">
        <div className="grow">
          {packing && <span className="eyebrow">W magazynie · {g.storage.length}</span>}
          <h3>
            {itemNames[p.kind]} · {p.rotation}°
          </h3>
          <span className={error ? "bad" : "subtle"}>
            {error ? refusals[error] : "Dotknij pola lub przeciągnij mebel."}
          </span>
        </div>
        <div className="nudges">
          <IconButton label="W lewo w górę" onClick={() => move(-1, 0)}>
            <ArrowLeft />
          </IconButton>
          <IconButton label="W prawo w górę" onClick={() => move(0, -1)}>
            <ArrowUp />
          </IconButton>
          <IconButton label="W lewo w dół" onClick={() => move(0, 1)}>
            <ArrowDown />
          </IconButton>
          <IconButton label="W prawo w dół" onClick={() => move(1, 0)}>
            <ArrowRight />
          </IconButton>
        </div>
      </div>
      <div className="split place-actions">
        <button className="text-action" onClick={close}>
          <X />
          Anuluj
        </button>
        <button
          className="button ghost"
          onClick={() => setPlacement({ ...p, rotation: ((p.rotation + 90) % 360) as Rotation })}
        >
          <RotateCw />
          Obróć
        </button>
        <button
          className="button green"
          data-guide="place"
          disabled={!!error}
          onClick={() => {
            const next = send({ type: "place", placement: p })
            if (!next) return
            const first = next.storage[0]
            if (packing && first) {
              const suggestion = findPlacement(next, { kind: first.kind, storage: first.id })
              setPlacement(suggestion)
              scene.current?.showItem(suggestion)
            } else {
              close()
              toast(packing ? "Rozstawiono wszystkie meble." : "Ustawiono · " + itemNames[p.kind])
            }
          }}
        >
          <Check />
          {action}
        </button>
      </div>
    </div>
  )
}
