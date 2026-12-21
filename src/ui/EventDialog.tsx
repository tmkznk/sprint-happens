import { ChevronRight, Lightbulb } from "lucide-react"
import { eventRules } from "../data/balance"
import { contracts, events } from "../data/copy"
import { extraPay, extraVolume } from "../engine/events"
import { money, points } from "./format"
import { Modal } from "./Modal"
import { useUI } from "./state"

export function EventDialog() {
  const { g, send } = useUI()
  const e = g.event!
  const info = events[e.id]
  const p = g.projects.find((p) => p.id === e.project)
  const target = p ?? g.archive.find((p) => p.id === e.project)
  return (
    <Modal title={info.name} className="event-modal">
      {target && (
        <div className="note">
          <Lightbulb /> {contracts[target.template].name}
        </div>
      )}
      <p>{info.body}</p>
      <div className="choices">
        {info.options.map((op, i) => {
          const effect = eventRules[e.id].options[i]
          const pay = p && extraPay(p, effect)
          const extra = p && extraVolume(p, effect)
          return (
            <button className="choice" key={i} onClick={() => send({ type: "event", option: i })}>
              <div className="grow">
                <b>{op.name}</b>
                <span>{op.effect}</span>
                {(!!extra || !!pay) && (
                  <small>
                    {[extra ? "Frontend +" + points(extra) + " pp" : "", pay ? "+" + money(pay) : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                )}
              </div>
              <ChevronRight />
            </button>
          )
        })}
      </div>
    </Modal>
  )
}
