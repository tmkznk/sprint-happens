import { defaultIdentity, people } from "../data/copy"
import type { Game, Person } from "./types"

export const nameLimit = 24
export const companyLimit = 36
export const genders = ["male", "female"] as const
export const faces = ["moustache", "plain", "glasses", "freckles", "beard"] as const
export const cuts = ["zaczes", "krótkie", "bob", "długie", "kok", "kucyk", "bez włosów"] as const
export const hairColors = ["#231c20", "#512916", "#a9572d", "#e7ae54", "#b8b5b2", "#86468c"] as const
export const skinColors = ["#f5d3b8", "#f0bd95", "#dc9969", "#b87850", "#8d5439", "#59372e"] as const
export const torsos = ["hoodie", "sweater", "shirt", "jacket"] as const
export const legs = ["jeans", "chinos", "black", "olive"] as const
export const torsoColors = { hoodie: "#0b897b", sweater: "#c84f38", shirt: "#447ec2", jacket: "#273857" }
export const legColors = { jeans: "#2d4661", chinos: "#be8c59", black: "#282834", olive: "#62693f" }

export interface PlayerProfile {
  name: string
  company: string
  gender: (typeof genders)[number]
  face: (typeof faces)[number]
  cut: (typeof cuts)[number]
  hair: (typeof hairColors)[number]
  skin: (typeof skinColors)[number]
  torso: (typeof torsos)[number]
  legs: (typeof legs)[number]
}

export const defaultProfile: PlayerProfile = {
  ...defaultIdentity,
  face: "moustache",
  cut: "zaczes",
  hair: hairColors[1],
  skin: skinColors[0],
  torso: "hoodie",
  legs: "jeans",
}

export const player = (g: Game) => g.profile ?? defaultProfile

/** Postać należy do kampanii. Katalog pracowników jest wspólny także dla edytora i wycieczki. */
export function founder(profile: PlayerProfile): Person {
  const base = people[0]
  return {
    ...base,
    profile,
    name: profile.name,
    skin: profile.skin,
    hair: profile.hair,
    cut: profile.cut,
    glasses: profile.face === "glasses",
    bio:
      profile.gender === "female"
        ? "Założycielka, prezeska, programistka i osoba upoważniona do wynoszenia śmieci. Zna frontend, backend i numer do człowieka, który zna resztę. Odeszła z etatu, bo nie chciała, żeby ktoś mówił jej, co ma robić. Teraz robią to wszyscy klienci."
        : base.bio,
  }
}

export const personFor = (g: Game, id: number): Person =>
  id === 0 && g.profile ? founder(g.profile) : people[id]
