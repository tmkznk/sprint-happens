import { useLayoutEffect, useRef, useState } from "react"
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Dices,
  Mars,
  RotateCcw,
  RotateCw,
  Sparkle,
  Venus,
} from "lucide-react"
import {
  companyLimit,
  cuts,
  defaultProfile,
  faces,
  genders,
  hairColors,
  legColors,
  legs,
  nameLimit,
  player,
  skinColors,
  torsoColors,
  torsos,
  type PlayerProfile,
} from "../engine/profile"
import type { Campaign } from "../platform/campaign"
import { profilePreview } from "../scene/profilePreview"
import { Logo } from "./atoms"
import { Modal } from "./Modal"

const faceNames = {
  moustache: "Wąsy",
  plain: "Gładka",
  glasses: "Okulary",
  freckles: "Piegi",
  beard: "Broda",
}
const cutNames = {
  zaczes: "Zaczes",
  krótkie: "Loki",
  bob: "Bob",
  długie: "Długie",
  kok: "Kok",
  kucyk: "Kucyk",
  "bez włosów": "Łysina",
}
const torsoNames = { hoodie: "Bluza", sweater: "Sweter", shirt: "Koszula", jacket: "Marynarka" }
const legNames = { jeans: "Dżinsy", chinos: "Chinosy", black: "Czarne", olive: "Oliwkowe" }
const skinNames = ["Porcelanowy", "Brzoskwiniowy", "Miodowy", "Karmelowy", "Brązowy", "Ciemnobrązowy"]
const hairNames = ["Czerń", "Brąz", "Rudy", "Blond", "Siwy", "Fiolet"]

function Cycle<T extends string>({
  label,
  options,
  value,
  names,
  colors,
  onChange,
}: {
  label: string
  options: readonly T[]
  value: T
  names: Record<T, string>
  colors?: Record<T, string>
  onChange: (choice: T) => void
}) {
  const change = (step: number) =>
    onChange(options[(options.indexOf(value) + step + options.length) % options.length])
  return (
    <div className="profile-row" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="profile-cycle">
        <button type="button" aria-label={"Wstecz: " + label} onClick={() => change(-1)}>
          <ChevronLeft />
        </button>
        <output>
          {colors && <i style={{ backgroundColor: colors[value] }} />}
          {names[value]}
        </output>
        <button type="button" aria-label={"Dalej: " + label} onClick={() => change(1)}>
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}

function Palette<T extends string>({
  label,
  options,
  value,
  names,
  onChange,
}: {
  label: string
  options: readonly T[]
  value: T
  names: string[]
  onChange: (color: T) => void
}) {
  return (
    <div className="profile-row" role="group" aria-label={label}>
      <span>{label}</span>
      <div className="profile-palette">
        {options.map((color, i) => (
          <button
            type="button"
            key={color}
            title={names[i]}
            aria-label={label + ": " + names[i]}
            aria-pressed={value === color}
            onClick={() => onChange(color)}
          >
            <span style={{ backgroundColor: color }}>{value === color && <Check />}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function Preview({ profile, cancel }: { profile: PlayerProfile; cancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const studio = useRef<ReturnType<typeof profilePreview> | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const pointer = useRef(0)
  useLayoutEffect(() => {
    const target = canvas.current
    if (!target) return
    const fail = () => setUnavailable(true)
    try {
      const current = profilePreview(target)
      studio.current = current
      target.addEventListener("webglcontextlost", fail)
      return () => {
        target.removeEventListener("webglcontextlost", fail)
        current.dispose()
        studio.current = null
      }
    } catch {
      fail()
    }
  }, [unavailable])
  useLayoutEffect(() => {
    studio.current?.show(profile)
  }, [profile, unavailable])
  if (unavailable)
    return (
      <Modal title="Nie udało się wyświetlić postaci" className="webgl-error" close={cancel}>
        <p>Gra wymaga WebGL 2. Zamknij zbędne karty lub włącz przyspieszenie sprzętowe w przeglądarce.</p>
        <button type="button" className="button yellow wide" onClick={() => setUnavailable(false)}>
          Spróbuj ponownie
        </button>
      </Modal>
    )
  return (
    <div className="profile-stage">
      <Sparkle className="spark-one" aria-hidden="true" />
      <Sparkle className="spark-two" aria-hidden="true" />
      <CodeXml aria-hidden="true" />
      <canvas
        ref={canvas}
        aria-label="Podgląd postaci 3D"
        onPointerDown={(e) => {
          pointer.current = e.clientX
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          studio.current?.turn((e.clientX - pointer.current) * 0.02)
          pointer.current = e.clientX
        }}
      />
      <button type="button" aria-label="Obróć w lewo" onClick={() => studio.current?.turn(-Math.PI / 4)}>
        <RotateCcw />
      </button>
      <button type="button" aria-label="Obróć w prawo" onClick={() => studio.current?.turn(Math.PI / 4)}>
        <RotateCw />
      </button>
    </div>
  )
}

interface Props {
  creating?: boolean
  initial?: PlayerProfile
  onSave: (profile: PlayerProfile) => void
  onCancel: () => void
  memory: boolean
}

export function NewCompany({ campaign }: { campaign: Campaign }) {
  const { mode, memory, retryChapter } = campaign.snapshot()
  const [pending, setPending] = useState<PlayerProfile>()
  const cancel = () => setPending(undefined)
  return (
    <>
      <Profile
        creating
        memory={memory}
        initial={
          mode === "menu" || mode === "playing" ? player(campaign.runtime.current().game) : defaultProfile
        }
        onCancel={campaign.cancelSetup}
        onSave={mode === "empty" ? campaign.fresh : setPending}
      />
      {pending && (
        <Modal title="Zacząć nową grę?" close={cancel}>
          <p>
            Zaczniesz od prologu w garażu. Nowa gra zastąpi {mode === "damaged" ? "uszkodzony" : "bieżący"}{" "}
            {memory ? "stan gry w tej karcie" : "zapis"}
            {retryChapter !== null && " i usunie punkt wznowienia rozdziału " + retryChapter}.
          </p>
          <div className="modal-actions">
            <button className="button ghost" onClick={cancel}>
              Anuluj
            </button>
            <button className="button danger" onClick={() => campaign.fresh(pending)}>
              Nowa gra
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}

export function Profile({ creating, initial = defaultProfile, onSave, onCancel, memory }: Props) {
  const [name, setName] = useState(initial.name)
  const [company, setCompany] = useState(initial.company)
  const [look, setLook] = useState(initial)
  const title = creating ? "Załóż firmę" : "Edytuj profil"
  const playerName = name.trim() || defaultProfile.name
  const companyName = company.trim() || defaultProfile.company
  function selectGender(gender: PlayerProfile["gender"]) {
    if (look.gender === gender) return
    const fromDefault = look.face === "moustache" && look.cut === "zaczes"
    const fromFemale = look.face === "plain" && look.cut === "długie"
    if (gender === "female" && fromDefault) setLook({ ...look, gender, face: "plain", cut: "długie" })
    else if (gender === "male" && fromFemale) setLook({ ...look, gender, face: "moustache", cut: "zaczes" })
    else setLook({ ...look, gender })
  }
  function randomize() {
    const pick = <T,>(options: readonly T[]) => options[Math.floor(Math.random() * options.length)]
    setLook({
      ...look,
      cut: pick(cuts),
      skin: pick(skinColors),
      hair: pick(hairColors),
      torso: pick(torsos),
      legs: pick(legs),
      face: pick(look.gender === "female" ? (["plain", "glasses", "freckles"] as const) : faces),
    })
  }
  return (
    <main className="profile" aria-label={title}>
      <div className="sky" aria-hidden="true">
        <div className="city" />
        <div className="clouds" />
      </div>
      <div className="profile-card">
        <div className="profile-preview">
          <Logo />
          <Preview profile={look} cancel={onCancel} />
          <div className="profile-sign">
            <b>{playerName}</b>
            <span>{companyName}</span>
          </div>
        </div>
        <form
          className="profile-form"
          onSubmit={(event) => {
            event.preventDefault()
            onSave({ ...look, name: playerName, company: companyName })
          }}
        >
          <div className="profile-heading">
            <h1>{creating ? "Twoja postać" : title}</h1>
            <button type="button" onClick={randomize}>
              <Dices /> Losuj wygląd
            </button>
          </div>
          <div className="profile-names">
            <label>
              Imię
              <input
                value={name}
                placeholder={defaultProfile.name}
                maxLength={nameLimit}
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Nazwa firmy
              <input
                value={company}
                placeholder={defaultProfile.company}
                maxLength={companyLimit}
                autoComplete="off"
                onChange={(event) => setCompany(event.target.value)}
              />
            </label>
          </div>
          <div className="profile-row" role="group" aria-label="Płeć">
            <span>Płeć</span>
            <div className="profile-gender">
              {genders.map((gender) => (
                <button
                  key={gender}
                  type="button"
                  aria-pressed={look.gender === gender}
                  onClick={() => selectGender(gender)}
                >
                  {gender === "male" ? (
                    <>
                      <Mars /> Mężczyzna
                    </>
                  ) : (
                    <>
                      <Venus /> Kobieta
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
          <Cycle
            label="Twarz"
            options={faces}
            names={faceNames}
            value={look.face}
            onChange={(face) => setLook({ ...look, face })}
          />
          <Cycle
            label="Włosy"
            options={cuts}
            names={cutNames}
            value={look.cut}
            onChange={(cut) => setLook({ ...look, cut })}
          />
          <Palette
            label="Kolor włosów"
            options={hairColors}
            names={hairNames}
            value={look.hair}
            onChange={(hair) => setLook({ ...look, hair })}
          />
          <Palette
            label="Kolor skóry"
            options={skinColors}
            names={skinNames}
            value={look.skin}
            onChange={(skin) => setLook({ ...look, skin })}
          />
          <Cycle
            label="Tors"
            options={torsos}
            names={torsoNames}
            colors={torsoColors}
            value={look.torso}
            onChange={(torso) => setLook({ ...look, torso })}
          />
          <Cycle
            label="Nogi"
            options={legs}
            names={legNames}
            colors={legColors}
            value={look.legs}
            onChange={(legs) => setLook({ ...look, legs })}
          />
          <div className="profile-actions">
            <button type="button" className="button ghost" onClick={onCancel}>
              Anuluj
            </button>
            <button type="submit" className="button yellow">
              {!creating ? (
                <>
                  Zapisz zmiany <Check />
                </>
              ) : (
                <>
                  {title} <ArrowRight />
                </>
              )}
            </button>
          </div>
          <p className="profile-save">
            {memory
              ? "Tryb bez zapisu. Profil zniknie po zamknięciu karty."
              : "Profil zapisze się razem z grą na tym urządzeniu."}
          </p>
        </form>
      </div>
    </main>
  )
}
