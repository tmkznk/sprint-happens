import { inBathroom } from "../../src/engine/bathrooms"
import { grid } from "../../src/engine/grid"
import { aim, motion } from "../../src/engine/motion"
import { employee, janusz } from "../../src/engine/staff"
import { bathroomBreaks } from "../../src/engine/toilet"
import type { Game } from "../../src/engine/types"
import { ticks } from "../../src/engine/util"

export function bathroomLoop(scene: Game) {
  const [room] = grid(scene).bathrooms
  const actor = employee(janusz)
  actor.cell = room.wc
  actor.facing = room.toilet.rotation
  aim(actor, "pee", room.wc)
  actor.elapsed = ticks(1.2)

  // Silnik prowadzi tylko Janusza. Reszta zespołu zostaje na planowaniu.
  const visit = { ...scene, staff: [actor] }
  return {
    game: { ...scene, staff: [...scene.staff, actor] },
    step() {
      motion(visit)
      bathroomBreaks(visit)
      // Po myciu zmieniamy cel przed pierwszym krokiem do biura.
      if (!inBathroom(actor)) aim(actor, "pee", room.wc)
    },
  }
}
