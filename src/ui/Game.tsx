import type { Campaign } from "../platform/campaign"
import { Shell } from "./Shell"
import { Context, useInterface } from "./state"

export function Game({ campaign }: { campaign: Campaign }) {
  const ui = useInterface(campaign)
  return (
    <Context.Provider value={ui}>
      <Shell />
    </Context.Provider>
  )
}
