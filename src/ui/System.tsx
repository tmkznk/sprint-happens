import { useState, useSyncExternalStore } from "react"
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  Box,
  Download,
  HardDrive,
  RefreshCw,
  RotateCcw,
  SkipForward,
  WifiOff,
} from "lucide-react"
import type { Campaign } from "../platform/campaign"
import { Jump, Logo } from "./atoms"
import { useUI } from "./state"

export function StartScreen({ campaign }: { campaign: Campaign }) {
  const state = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  const [reset, ask] = useState(false)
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
        {status === "damaged" &&
          (reset ? (
            <>
              <h2>Zacząć od nowa?</h2>
              <p>Nowa misja zastąpi uszkodzony zapis.</p>
              <button className="button danger wide" onClick={() => campaign.fresh(0)}>
                Rozpocznij prolog
              </button>
              <button className="button ghost wide" onClick={() => ask(false)}>
                Anuluj
              </button>
            </>
          ) : (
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
              {state.canRetry && (
                <button className="button ghost wide" onClick={campaign.repeat}>
                  Wróć do początku rozdziału 2
                </button>
              )}
              <button className="button ghost wide" onClick={() => ask(true)}>
                Nowa misja
              </button>
            </>
          ))}
      </div>
    </main>
  )
}
export function SaveAlert() {
  const { app, open } = useUI()
  if (!app.error && !app.memory) return null
  return (
    <button className="storage-alert" role="alert" onClick={() => open("settings")}>
      <AlertTriangle />
      {app.memory ? "Gra bez zapisu" : "Błąd zapisu · spróbuj ponownie"}
    </button>
  )
}
export function System() {
  const { app, offline, campaign, confirm, restart, toast, g } = useUI()
  const status = {
    checking: "Pobieranie plików…",
    dev: "Tryb deweloperski",
    file: "Wszystkie pliki w HTML",
    ready: "Gra gotowa offline",
    failed: "Brak pełnego pakietu offline",
  }
  return (
    <>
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
        <div className="row">
          <WifiOff />
          <b>{status[offline.status]}</b>
        </div>
        {offline.status === "file" ? (
          <p className="subtle">
            To wersja przenośna. Aby zainstalować grę na ekranie głównym, uruchom wersję internetową.
          </p>
        ) : offline.install === "installed" ? (
          <span className="good">Aplikacja zainstalowana</span>
        ) : offline.install === "native" ? (
          <button className="button yellow" onClick={campaign.offline.install}>
            <Download />
            Zainstaluj grę
          </button>
        ) : (
          <details className="more">
            <summary>
              <Download />
              Jak zainstalować grę?
            </summary>
            <p>
              {offline.install === "ios"
                ? "W Safari stuknij Udostępnij, wybierz „Do ekranu początkowego”, a potem „Dodaj”."
                : "Otwórz menu przeglądarki i wybierz „Zainstaluj aplikację” lub „Dodaj do ekranu głównego”. Instalacja wymaga obsługiwanej przeglądarki i bezpiecznego połączenia."}
            </p>
          </details>
        )}
        {offline.update && (
          <button
            className="button yellow"
            disabled={offline.upgrading || app.memory}
            onClick={() =>
              confirm({
                title: "Zaktualizować grę?",
                body: "Gra przejdzie na pauzę. Po udanym zapisie aplikacja wczyta nową wersję.",
                label: "Zaktualizuj",
                action: async () => {
                  if (!(await campaign.update()))
                    toast("Aktualizacja nie powiodła się. Gra pozostała w tej wersji.", true)
                },
              })
            }
          >
            <RefreshCw />
            Dostępna aktualizacja
          </button>
        )}
      </div>
      <div className="card system">
        <div className="row">
          <Box />
          <b>Grafika biura · {app.simple ? "2D" : "3D"}</b>
        </div>
        <p className="subtle">
          {app.simple
            ? "Aktywny jest lżejszy widok. Grafika 3D wymaga WebGL 2."
            : "Jeśli gra działa wolno, wybierz lżejszy widok."}{" "}
          Zmiana wstrzyma grę i zachowa postępy.
        </p>
        <button className="button ghost" onClick={() => campaign.graphics(!app.simple)}>
          {app.simple ? "Włącz 3D" : "Włącz widok 2D"}
        </button>
      </div>
      <Jump icon={<RotateCcw />} onClick={() => restart(1)}>
        Nowa gra
      </Jump>
      {g.chapter === 0 ? (
        <Jump icon={<SkipForward />} onClick={() => restart(1, true)}>
          Pomiń prolog
        </Jump>
      ) : (
        <Jump icon={<BookOpenCheck />} onClick={() => restart(0)}>
          Zagraj w prolog
        </Jump>
      )}
    </>
  )
}
