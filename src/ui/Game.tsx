import { useEffect } from "react"
import type { Campaign } from "../platform/campaign"
import { defaultProfile, player } from "../engine/profile"
import { Profile } from "./Profile"
import { Shell } from "./Shell"
import { Context, useInterface } from "./state"

export function Game({ campaign }: { campaign: Campaign }) {
  const ui = useInterface(campaign)
  const { company } = player(ui.g)
  useEffect(() => {
    const original = document.title
    document.title = original.replace(defaultProfile.company, () => company)
    return () => {
      document.title = original
    }
  }, [company])
  if (ui.editingProfile)
    return (
      <Profile
        initial={player(ui.g)}
        memory={ui.app.memory}
        onCancel={() => ui.setEditingProfile(false)}
        onSave={(profile) => {
          campaign.updateProfile(profile)
          ui.setEditingProfile(false)
          ui.close()
        }}
      />
    )
  return (
    <Context.Provider value={ui}>
      <Shell />
    </Context.Provider>
  )
}
