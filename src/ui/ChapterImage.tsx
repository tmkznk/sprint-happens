import { useLayoutEffect, useState } from "react"
import { pictures } from "../data/labels"
import { defaultProfile } from "../engine/profile"
import { useUI } from "./state"

export function ChapterImage({ page, alt = "" }: { page: number; alt?: string }) {
  const { g, scene } = useUI()
  const [photo, setPhoto] = useState<string>()
  useLayoutEffect(() => {
    const p = g.profile
    if (page !== 0 || !p) return
    const appearance = ["gender", "face", "cut", "skin", "hair", "torso", "legs"] as const
    if (appearance.some((key) => p[key] !== defaultProfile[key])) setPhoto(scene.current?.garagePicture())
  }, [page, g.profile, scene])
  if (page === 0 && photo) return <img className="garage-photo" alt={alt} src={photo} />
  return <img alt={alt} src={pictures[page]} />
}
