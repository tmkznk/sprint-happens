import { decode, encode, type Envelope, type Snapshot } from "./schema"

export const DB_NAME = "januszsoft-office-3d"
export const STORE = "campaign"
const DATABASE_VERSION = 2
const LEASE = 60_000
const WRITER = "writer"

interface Owner {
  slot: string
  id: string
  seen: number
  released: boolean
}
export interface Data {
  status: "ok" | "empty" | "damaged"
  current: Snapshot | null
  previous: Snapshot | null
  chapterStart: Snapshot | null
}
export class NotOwner extends Error {}

export function connect(id: string, name = DB_NAME): Promise<Vault> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name, DATABASE_VERSION)
    req.onupgradeneeded = () => {
      const store = req.result.objectStoreNames.contains(STORE)
        ? req.transaction!.objectStore(STORE)
        : req.result.createObjectStore(STORE)
      // Poprzedni format bazy miał oddzielny klucz właściciela.
      // Wersja danych kampanii i wszystkie trzy kopie pozostają bez zmian.
      store.delete("owner")
      if (!store.indexNames.contains(WRITER)) store.createIndex(WRITER, "slot", { unique: true })
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(Error("Baza zajęta"))
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => db.close()
      resolve(new Vault(db, id))
    }
  })
}
const writerKey = (id: string) => "writer:" + id

function readChapterStart(raw: unknown) {
  const start = decode(raw)
  if (!start || start.story !== null || start.delivery !== null) return null
  const g = start.session.game
  if (g.chapter === 0 || (g.chapter === 1 && g.day !== 1)) return null
  if (g.phase !== "work" || g.tick !== 0 || g.result || g.furniture.length || g.delivered) return null
  return start
}

/** Każda karta zapisuje znacznik pod własnym kluczem, zawsze z tą samą
 * wartością unikalnego indeksu. Zmienić właściciela może wyłącznie acquire.
 * Spóźniona próba zapisu starej karty anuluje transakcję w całości. */
export class Vault {
  private last?: Envelope
  private owns = false
  constructor(
    private db: IDBDatabase,
    readonly id: string,
  ) {}
  close() {
    this.owns = false
    this.db.close()
  }
  private renew(store: IDBObjectStore, released: boolean) {
    store.put({ slot: WRITER, id: this.id, seen: Date.now(), released } satisfies Owner, writerKey(this.id))
  }
  acquire(force = false): Promise<Data | null> {
    this.owns = false
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, "readwrite")
      const store = tx.objectStore(STORE)
      const writer = store.index(WRITER).get(WRITER)
      const current = store.get("current"),
        previous = store.get("previous"),
        chapter = store.get("chapterStart")
      let allowed = false
      writer.onsuccess = () => {
        const owner: Owner | undefined = writer.result
        if (owner && owner.id !== this.id) {
          if (!force && !owner.released && Math.abs(Date.now() - owner.seen) < LEASE) return
          store.delete(writerKey(owner.id))
        }
        this.renew(store, false)
        allowed = true
        tx.commit?.()
      }
      tx.onabort = () => reject(tx.error ?? Error("Przerwano odczyt"))
      tx.oncomplete = () => {
        if (!allowed) {
          resolve(null)
          return
        }
        this.owns = true
        const main = decode(current.result)
        this.last = main ? current.result : undefined
        const blank =
          current.result === undefined && previous.result === undefined && chapter.result === undefined
        resolve({
          status: main ? "ok" : blank ? "empty" : "damaged",
          current: main,
          previous: decode(previous.result),
          chapterStart: readChapterStart(chapter.result),
        })
      }
    })
  }
  /** Pominięcie chapter zachowuje punkt wznowienia, null usuwa go razem z zapisem nowej gry. */
  write(value: Snapshot | null, chapter?: Snapshot | null, release = false): Promise<boolean> {
    if (!this.owns) return Promise.reject(new NotOwner())
    const current = value && encode(value)
    const start = chapter && encode(chapter)
    if ((current && !decode(current)) || (start && !decode(start)))
      return Promise.reject(Error("Niespójny stan gry"))
    // Wszystkie operacje trafiają do kolejki w jednym obrocie pętli. Jawny
    // commit nie wymaga callbacku w zamykanym dokumencie, także przy F5.
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE, "readwrite")
      const store = tx.objectStore(STORE)
      const old = this.last
      tx.onabort = () => {
        if (current && this.last === current) this.last = old
        if (tx.error?.name === "ConstraintError") {
          this.owns = false
          reject(new NotOwner())
        } else reject(tx.error ?? Error("Przerwano zapis"))
      }
      tx.oncomplete = () => resolve(true)
      try {
        this.renew(store, release)
        if (start) store.put(start, "chapterStart")
        else if (chapter === null) store.delete("chapterStart")
        if (current) {
          if (old && old.payload !== current.payload) store.put(old, "previous")
          store.put(current, "current")
          this.last = current
        }
        if (release) this.owns = false
        tx.commit?.()
      } catch (error) {
        tx.abort()
        reject(error)
      }
    })
  }
}
