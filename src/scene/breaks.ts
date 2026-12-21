import * as T from "three"
import { bake, bar, group, oval, vapor, white } from "./kit"
import { cup } from "./objects"
import { luminous } from "./surfaces"

const ease = T.MathUtils.smoothstep
function beat(t: number, a: number, b: number, c: number, d: number) {
  return ease(t, a, b) * (1 - ease(t, c, d))
}

export type BreakKind = "coffee" | "smoke"
export function breakMotion(kind: BreakKind, time: number, id: number) {
  if (kind === "coffee") {
    const t = (time + 0.323 * id) % 5.4
    const raise = beat(t, 0.58, 1.67, 2.98, 4.12)
    const sip = beat(t, 1.57, 2.12, 2.45, 3.04)
    return {
      kind,
      raise,
      sip,
      inhale: 0,
      exhale: 0,
      nod: 0.094 * beat(t, 0.07, 0.62, 0.91, 1.5) - 0.252 * sip,
    }
  }
  const t = (time + 0.103 * id) % 6.2
  const raise = beat(t, 0.38, 1.36, 2.59, 3.65)
  const inhale = beat(t, 1.27, 1.9, 2.29, 2.73)
  const exhale = beat(t, 2.93, 3.34, 3.77, 4.4)
  return { kind, raise, sip: 0, inhale, exhale, nod: 0.085 * raise - 0.138 * exhale }
}

type Motion = ReturnType<typeof breakMotion>

// Każda drobinka pamięta miejsce emisji. Kiedy ręka opada, wcześniejsza
// smuga nadal unosi się w powietrzu. Ruch korzysta wyłącznie z zegara gry.
function trail(parent: T.Group, count: number) {
  const motes = Array.from({ length: count }, () => ({
    puff: vapor(parent),
    origin: new T.Vector3(),
    generation: -1,
    alpha: 0,
  }))
  const previous = new T.Vector3()
  let last = -Infinity
  function reset() {
    last = -Infinity
    for (const { puff } of motes) puff.visible = false
  }
  function emit(time: number, source: T.Vector3, amount: number, mode: "cup" | "tip" | "breath") {
    const outward = mode === "breath"
    const life = outward ? 1.29 : mode === "tip" ? 1.11 : 0.86
    const dt = time - last
    for (let i = 0; i < count; i++) {
      const m = motes[i],
        v = m.puff
      const clock = time / life + i / count
      const generation = Math.floor(clock),
        age = clock - generation
      if (dt < 0 || dt > life || generation !== m.generation) {
        m.generation = generation
        m.alpha = amount
        if (dt > 0 && dt < 0.23) m.origin.lerpVectors(previous, source, Math.max(0, 1 - (age * life) / dt))
        else m.origin.copy(source)
      }
      v.visible = m.alpha > 0.001
      if (!v.visible) continue
      const swirl = Math.sin(i * 2.39 + time * 2.1 + age * 3.48)
      const spread = age * (outward ? 0.19 : 0.078)
      const drift = outward ? 0.59 * (1 - (1 - age) ** 2) : 0.031 * age
      const rise = outward ? 0.056 + 0.41 * age ** 2 : 0.425 * age
      v.position.set(
        m.origin.x + spread * (0.6 + swirl * 0.55),
        m.origin.y + rise,
        m.origin.z + drift + spread * 0.41 * Math.cos(i * 1.83 + time),
      )
      v.material.opacity = m.alpha * Math.sin(Math.PI * age) * (1 - age * 0.77)
      v.material.rotation = swirl * 0.48 - age * 0.46
      const width = outward ? 0.102 + 0.44 * age : 0.053 + 0.149 * age
      v.scale.set(width, width * (outward ? 0.88 : 1.72), 1)
    }
    last = time
    previous.copy(source)
  }
  return { emit, reset }
}

/** Rekwizyty i nadgarstek używają tego samego układu współrzędnych.
 * Przy łyku brzeg kubka opiera się o usta także podczas odchylenia głowy. */
export function breakProps(torso: T.Group) {
  const coffee = group(torso),
    cigarette = group(torso)
  coffee.name = "mug"
  cigarette.name = "cigarette"
  const scale = 1.07
  cup(coffee, 0, 0, 0, 0xe27527, scale)
  bake(coffee)
  bar(cigarette, [0, 0, 0], [0, 0, 0.071], 0.0145, 0xc48544)
  bar(cigarette, [0, 0, 0.069], [0, 0, 0.267], 0.014, white)
  bar(cigarette, [0, 0, 0.267], [0, 0, 0.281], 0.014, 0x645c57)
  bake(cigarette)
  const ember = group(cigarette, 0, 0, 0.282)
  oval(ember, 0, 0, 0, 0.015, 0.015, 0.014, luminous(0xff6027))
  bake(ember, false)
  const mouth = new T.Vector3(),
    local = new T.Vector3(),
    wrist = new T.Vector3(),
    stream = new T.Vector3()
  let wisp: ReturnType<typeof trail> | undefined, cloud: ReturnType<typeof trail> | undefined
  let last: BreakKind | undefined
  function animate(m: Motion | null, time: number, head: T.Group, reduced: boolean) {
    coffee.visible = m?.kind === "coffee"
    cigarette.visible = m?.kind === "smoke"
    if (last !== m?.kind) {
      wisp?.reset()
      cloud?.reset()
      last = m?.kind
    }
    if (!m) return wrist
    mouth.set(0.009, -0.202, 0.339).applyQuaternion(head.quaternion).add(head.position)
    const arc = Math.sin(Math.PI * m.raise)
    if (m.kind === "coffee") {
      coffee.rotation.x = -0.07 * m.raise - 0.54 * m.sip
      const rim = local.set(0, 0.193, -0.098).multiplyScalar(scale).applyQuaternion(coffee.quaternion)
      coffee.position.set(0.158, 0.255 + 0.009 * Math.sin(time * 1.85), 0.405)
      coffee.position.lerp(mouth.sub(rim), m.raise)
      // Przed podniesieniem do ust kubek omija kolbę i pokrętła ekspresu.
      coffee.position.z -= 0.023 * arc
      wrist
        .set(0.144, 0.108, -0.034)
        .multiplyScalar(scale)
        .applyQuaternion(coffee.quaternion)
        .add(coffee.position)
      stream.set(0, 0.196, 0).multiplyScalar(scale).applyQuaternion(coffee.quaternion).add(coffee.position)
    } else {
      // Na tarasie ludzie stoją w dwóch rzędach. Papieros kieruje się
      // w dół, żeby żar pozostawał w obrysie zajętego pola.
      cigarette.rotation.set(0.57 + 0.11 * m.raise, 0.12 + 0.085 * m.raise + head.rotation.y, 0, "YXZ")
      cigarette.position.set(0.174, 0.14 + 0.013 * Math.sin(time * 1.89), 0.262)
      cigarette.position.lerp(mouth, m.raise)
      cigarette.position.z += 0.019 * arc
      wrist.set(0.041, -0.056, 0.076).applyQuaternion(cigarette.quaternion).add(cigarette.position)
      stream.copy(ember.position).applyQuaternion(cigarette.quaternion).add(cigarette.position)
      ember.scale.setScalar(0.82 + 0.57 * m.inhale)
    }
    if (!reduced) {
      wisp ??= trail(torso, 9)
      if (m.kind === "coffee") wisp.emit(time, stream, 0.265 * (1 - 0.82 * m.raise), "cup")
      else {
        wisp.emit(time, stream, 0.344 * (1 - 0.61 * m.inhale), "tip")
        if (m.exhale > 0) cloud ??= trail(torso, 11)
        cloud?.emit(time, mouth, 0.254 * m.exhale, "breath")
      }
    } else {
      wisp?.reset()
      cloud?.reset()
    }
    return wrist
  }
  return { animate, coffee, cigarette }
}
