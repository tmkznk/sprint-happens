import { createRoot } from "react-dom/client"
import { useEffect, useSyncExternalStore } from "react"
import { Campaign } from "./platform/campaign"
import { Shell } from "./ui/Shell"
import { StartScreen } from "./ui/System"
import { Context, useInterface } from "./ui/state"
import "./ui/theme.css"
import "./ui/panels.css"
import "./ui/responsive.css"
import "./ui/story.css"
import "./ui/quick.css"

const campaign = new Campaign()
function Game() {
  const ui = useInterface(campaign)
  return (
    <Context.Provider value={ui}>
      <Shell />
    </Context.Provider>
  )
}
function App() {
  const status = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  useEffect(() => campaign.start(), [])
  if (status.mode !== "playing") return <StartScreen campaign={campaign} />
  return <Game key={status.generation} />
}
createRoot(document.getElementById("root")!).render(<App />)
