import { createRoot } from "react-dom/client"
import { useEffect, useState, useSyncExternalStore } from "react"
import { startAnalytics, track } from "./platform/analytics"
import { Campaign } from "./platform/campaign"
import { Game } from "./ui/Game"
import { NewCompany } from "./ui/Profile"
import { MainMenu } from "./ui/MainMenu"
import { StartScreen } from "./ui/System"
import { Editor } from "./editor/Editor"
import "./ui/theme.css"
import "./ui/panels.css"
import "./ui/responsive.css"
import "./ui/story.css"
import "./ui/quick.css"
import "./editor/editor.css"
import "./ui/profile.css"
import "./ui/menu.css"

function Play({ campaign }: { campaign: Campaign }) {
  const status = useSyncExternalStore(campaign.subscribe, campaign.snapshot)
  if (status.creating) return <NewCompany campaign={campaign} />
  if (status.mode === "empty" || status.mode === "menu") return <MainMenu campaign={campaign} />
  if (status.mode !== "playing") return <StartScreen campaign={campaign} />
  return <Game key={status.generation} campaign={campaign} />
}

const isEditor = () => location.hash === "#edytor" || location.hash === "#edytor/nowy"
function App() {
  const [editing, setEditing] = useState(isEditor)
  const [campaign, setCampaign] = useState(() => (isEditor() ? null : new Campaign()))
  useEffect(() => {
    function route() {
      if (isEditor()) campaign?.runtime.pause()
      else if (!campaign) setCampaign(new Campaign())
      setEditing(isEditor())
    }
    window.addEventListener("hashchange", route)
    return () => window.removeEventListener("hashchange", route)
  }, [campaign])
  useEffect(() => {
    if (editing) track("editor-opened")
  }, [editing])
  // Wejście wprost do edytora nie przejmuje zapisu gry. Po otwarciu
  // z menu zachowujemy zatrzymaną sesję, także tę bez pamięci witryny.
  useEffect(() => campaign?.start(), [campaign])
  return editing || !campaign ? <Editor /> : <Play campaign={campaign} />
}
createRoot(document.getElementById("root")!).render(<App />)
if (import.meta.env.PROD) startAnalytics()
