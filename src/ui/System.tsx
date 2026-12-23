import { useState, useSyncExternalStore } from "react"
import {
  AlertTriangle,
  CircleCheck,
  House,
  ArrowRight,
  Download,
  DraftingCompass,
  HardDrive,
  RefreshCw,
  WifiOff,
} from "lucide-react"
import type { Campaign } from "../platform/campaign"
import { personFor } from "../engine/profile"
import { Avatar, Jump, Logo } from "./atoms"
import { Modal } from "./Modal"
import { useUI } from "./state"

export function StartScreen({ campaign }: { campaign: Campaign }) {
  const state = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  const status = state.mode
  return (
    <main className="startup">
      <div className="startup-logo">
        <Logo />
      </div>
      <div className="start-card">
        {status === "loading" && <p role="status">Otwieramy biuro…</p>}
        {status === "duplicate" && (
          <>
            <h2>Gra jest otwarta w innej karcie</h2>
            <p>Przejęcie gry zatrzyma drugą kartę i wczyta ostatni zapis.</p>
            <button className="button yellow wide" onClick={campaign.takeOver}>
              Graj tutaj <ArrowRight />
            </button>
          </>
        )}
        {status === "unavailable" && (
          <>
            <h2>Nie udało się otworzyć zapisu</h2>
            <p>Sprawdź, czy przeglądarka pozwala zapisywać dane na urządzeniu.</p>
            <button className="button yellow wide" onClick={campaign.retry}>
              <RefreshCw />
              Spróbuj ponownie
            </button>
            <button className="button ghost wide" onClick={campaign.withoutStorage}>
              Graj bez zapisu
            </button>
          </>
        )}
        {status === "damaged" && (
          <>
            <h2>Nie można wczytać zapisu</h2>
            <p>Zapis jest uszkodzony lub pochodzi z innej wersji gry.</p>
            {state.backupDay !== null ? (
              <button className="button yellow wide" onClick={campaign.backup}>
                Wczytaj kopię · dzień {state.backupDay}
              </button>
            ) : (
              <p>Brak poprawnej kopii poprzedniego zapisu.</p>
            )}
            {state.retryChapter !== null && (
              <button className="button ghost wide" onClick={campaign.repeat}>
                Wróć do początku rozdziału {state.retryChapter}
              </button>
            )}
            <button className="button ghost wide" onClick={campaign.setup}>
              Nowa gra
            </button>
          </>
        )}
      </div>
    </main>
  )
}
export function SaveAlert() {
  const { app, open, campaign } = useUI()
  if (campaign.exitTest) return null
  if (!app.error && !app.memory) return null
  return (
    <button className="storage-alert" role="alert" onClick={() => open("menu")}>
      <AlertTriangle />
      {app.memory ? "Gra bez zapisu" : "Błąd zapisu · spróbuj ponownie"}
    </button>
  )
}
export function System() {
  const { app, campaign, toast, g, setEditingProfile } = useUI()
  if (campaign.exitTest)
    return (
      <>
        <p>Trwa test poziomu „{g.level?.name}”. Zmiany w trakcie gry nie wpłyną na projekt ani kampanię.</p>
        <Jump icon={<DraftingCompass />} onClick={campaign.exitTest}>
          Wróć do edytora
        </Jump>
      </>
    )
  return (
    <>
      <ReturnToMenu />
      <div className="card system">
        <div className="row">
          <HardDrive />
          <b>
            {app.memory
              ? "Tryb bez zapisu"
              : app.error
                ? "Nie udało się zapisać gry"
                : app.saved
                  ? "Zapisano na urządzeniu"
                  : "Zapisywanie…"}
          </b>
        </div>
        {app.memory ? (
          <p>Po zamknięciu karty utracisz postęp. Włącz pamięć witryn i otwórz grę ponownie.</p>
        ) : (
          <button
            className="button ghost"
            onClick={async () => {
              if (await campaign.save()) toast("Zapisano grę.")
              else toast("Błąd zapisu. Sprawdź wolne miejsce.", true)
            }}
          >
            {app.error ? "Ponów zapis" : "Zapisz teraz"}
          </button>
        )}
        <hr />
        <DeviceOptions campaign={campaign} />
      </div>
      <Jump
        icon={<Avatar person={personFor(g, 0)} size={36} />}
        onClick={() => {
          campaign.runtime.pause()
          setEditingProfile(true)
        }}
      >
        Edytuj profil
      </Jump>
    </>
  )
}

export function ReturnToMenu() {
  const { campaign, app } = useUI()
  const [pending, setPending] = useState(false)
  async function leave() {
    setPending(true)
    if (!(await campaign.returnToMenu())) setPending(false)
  }
  return (
    <>
      <button className="button green wide" onClick={leave} disabled={pending}>
        <House /> {pending ? "Zapisywanie…" : "Wróć do menu głównego"}
      </button>
      {app.error && (
        <p className="caution" role="alert">
          Nie udało się zapisać gry. Sprawdź wolne miejsce i spróbuj ponownie.
        </p>
      )}
    </>
  )
}

const statusText = {
  checking: "Pobieranie plików…",
  dev: "Tryb deweloperski",
  file: "Wszystkie pliki w HTML",
  ready: "Gra gotowa offline",
  failed: "Brak pełnego pakietu offline",
}

export function DeviceOptions({ campaign, compact = false }: { campaign: Campaign; compact?: boolean }) {
  const offline = useSyncExternalStore(campaign.offline.subscribe, campaign.offline.snapshot)
  const { memory, mode } = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  const [dialog, show] = useState<"install" | "update" | "failed" | null>(null)
  const close = () => show(null)
  const native = offline.install === "native"
  return (
    <>
      <span className="row offline-state" data-state={offline.status}>
        {offline.status === "ready" || offline.status === "file" ? <CircleCheck /> : <WifiOff />}
        <b>{statusText[offline.status]}</b>
      </span>
      {offline.status === "file" ? (
        !compact && (
          <p className="subtle">
            To wersja przenośna. Aby zainstalować grę na ekranie głównym, uruchom wersję internetową.
          </p>
        )
      ) : offline.install === "installed" ? (
        !compact && <span className="good">Aplikacja zainstalowana</span>
      ) : (
        <button
          className={compact ? "title-install" : native ? "button yellow" : "link"}
          onClick={native ? campaign.offline.install : () => show("install")}
        >
          <Download />
          {native || compact ? "Zainstaluj grę" : "Jak zainstalować grę?"}
        </button>
      )}
      {offline.update && !memory && (
        <button
          className={compact ? "title-update" : "button yellow"}
          disabled={offline.upgrading}
          onClick={() => show("update")}
        >
          <RefreshCw />
          Dostępna aktualizacja
        </button>
      )}
      {dialog === "install" && (
        <Modal title="Jak zainstalować grę?" close={close}>
          <p>
            {offline.install === "ios"
              ? "W Safari stuknij Udostępnij, wybierz „Do ekranu początkowego”, a potem „Dodaj”."
              : "Otwórz menu przeglądarki i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”. Instalacja wymaga obsługiwanej przeglądarki i bezpiecznego połączenia."}
          </p>
        </Modal>
      )}
      {dialog === "update" && (
        <Modal title="Zaktualizować grę?" close={offline.upgrading ? undefined : close}>
          <p>
            {mode === "playing"
              ? "Gra przejdzie na pauzę. Po udanym zapisie aplikacja wczyta nową wersję."
              : "Gra uruchomi się ponownie w nowej wersji. Twój postęp zostanie zachowany."}
          </p>
          <div className="modal-actions">
            <button className="button ghost" disabled={offline.upgrading} onClick={close}>
              Anuluj
            </button>
            <button
              className="button yellow"
              disabled={offline.upgrading}
              onClick={async () => {
                if (!(await campaign.update())) show("failed")
              }}
            >
              Zaktualizuj
            </button>
          </div>
        </Modal>
      )}
      {dialog === "failed" && (
        <Modal title="Aktualizacja nie powiodła się" close={close}>
          <p>Gra pozostała w tej wersji. Sprawdź zapis i spróbuj ponownie.</p>
        </Modal>
      )}
    </>
  )
}
