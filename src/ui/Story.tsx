import { ArrowRight, Award, PartyPopper, RotateCcw } from "lucide-react"
import type { CSSProperties } from "react"
import { defaultIdentity, finaleFor, stories, storiesFor } from "../data/copy"
import { relocate } from "../engine"
import { player } from "../engine/profile"
import { ChapterImage } from "./ChapterImage"
import { Daily } from "./Management"
import { Modal } from "./Modal"
import { TourLink } from "./System"
import { useUI } from "./state"

import { pictures } from "../data/labels"
const locations = [
  "Garaż z pierwszym stanowiskiem pracy",
  "Pierwsze biuro z pokojem relaksu",
  "Nowa siedziba z salą konferencyjną",
  "Twoje biurko po zakończeniu kampanii",
]

function CampaignSummary() {
  const { g } = useUI()
  const { company } = player(g)
  const subject =
    company === defaultIdentity.company ? company + " przeszedł" : "Firma " + company + " przeszła"
  return (
    <p>
      {subject} drogę od garażu do Scruma w {g.day} dni.
    </p>
  )
}

export function StoryDialog() {
  const { app, campaign, restart, g } = useUI()
  const page = app.story!
  if (page === "end")
    return (
      <Modal title="Kampania ukończona!" className="ending">
        <img className="finish-art" src={pictures[3]} alt={locations[3]} />
        <CampaignSummary />
        <button className="button yellow wide" onClick={() => restart(1)}>
          Nowa gra
        </button>
        <button className="button ghost wide" onClick={() => restart(0)}>
          Zagraj w prolog
        </button>
        <button className="link" onClick={() => campaign.story(3)}>
          Przeczytaj epilog jeszcze raz
        </button>
      </Modal>
    )
  const s = storiesFor(player(g))[page]
  return (
    <Modal title={s.title} className="story">
      <div className="story-art">
        <ChapterImage page={page} alt={locations[page]} />
        <span>{s.stage}</span>
        {page === 0 && <TourLink compact />}
      </div>
      <div className="story-text">
        <div className="eyebrow">{s.subtitle}</div>
        <h2>{s.title}</h2>
        {s.body.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
      <div className="story-foot">
        {page === 0 && (
          <button className="link" onClick={() => restart(1, true)}>
            Pomiń prolog
          </button>
        )}
        <button className="button yellow" onClick={() => campaign.story(page === 3 ? "end" : null)}>
          {s.action}
          <ArrowRight />
        </button>
      </div>
    </Modal>
  )
}
function Confetti() {
  return (
    <div aria-hidden="true" className="confetti">
      {Array.from({ length: 54 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--dx": Math.cos(i * 2.4) * (85 + (i % 15) * 17) + "px",
              "--dy": Math.sin(i * 2.4) * (70 + (i % 17) * 14) + "px",
              "--rot": i * 63 + "deg",
              "--c": ["#fac138", "#118874", "#f55e56", "#5c92ee", "#ff8241"][i % 5],
              "--len": 1090 + ((i * 141) % 510) + "ms",
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
export function ResultDialog() {
  const { g, campaign, app, restart, runtime } = useUI()
  if (campaign.exitTest)
    return (
      <Modal title={g.result === "won" ? "Poziom ukończony!" : "Koniec próby"}>
        {g.report && <Daily report={g.report} />}
        <button className="button yellow wide" onClick={campaign.exitTest}>
          Wróć do edytora
        </button>
      </Modal>
    )
  if (g.result === "tutorial") {
    const finale = finaleFor(player(g))
    return (
      <Modal title={finale.title} className="celebration">
        <Confetti />
        <div className="eyebrow">
          <PartyPopper />
          Prolog ukończony
        </div>
        {finale.body.map((text) => (
          <p key={text}>{text}</p>
        ))}
        <p className="note">{finale.summary}</p>
        <button className="button yellow wide" onClick={() => campaign.fresh(1)}>
          {finale.action}
          <ArrowRight />
        </button>
      </Modal>
    )
  }
  if (g.result === "lost")
    return (
      <Modal title="Bankructwo">
        <p>Minął okres ratunkowy. Po rozliczeniu dnia {g.day} saldo firmy nadal jest ujemne.</p>
        {g.report && <Daily report={g.report} />}
        {g.chapter === 2 &&
          (app.canRetry ? (
            <button className="button yellow wide" onClick={campaign.repeat}>
              <RotateCcw /> Ponów rozdział 2
            </button>
          ) : (
            <p className="caution">Kopia początku rozdziału 2 jest niedostępna.</p>
          ))}
        <button className="button ghost wide" onClick={() => restart(g.chapter ? 1 : 0)}>
          {g.chapter ? "Nowa gra" : "Powtórz prolog"}
        </button>
      </Modal>
    )
  return (
    <Modal title={g.chapter === 1 ? "Rozdział ukończony!" : "Kampania ukończona!"} className="celebration">
      <Confetti />
      <div className="eyebrow">
        <Award />
        {stories[g.chapter].stage} · dzień {g.day}
      </div>
      {g.chapter === 2 ? (
        <CampaignSummary />
      ) : (
        <p>
          Firmę {player(g).company} stać na większe biuro. Zespół i projekty przechodzą z tobą, a meble trafią
          do magazynu.
        </p>
      )}
      {g.report && <Daily report={g.report} />}
      <button
        className="button yellow wide"
        onClick={() => {
          if (g.chapter === 2) campaign.story(3)
          else {
            const next = relocate(runtime.current())
            if (next) campaign.bigger(next)
          }
        }}
      >
        {g.chapter === 1 ? "Dalej: rozdział 2" : "Epilog"}
        <ArrowRight />
      </button>
    </Modal>
  )
}
