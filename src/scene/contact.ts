import * as T from "three"
import { station, conferenceTop } from "./seat"
import { legends } from "./keycaps"

/** Jedna tekstura dla wszystkich stanowisk w grze. Kanały R i G przechowują
 * cienie akcesoriów na biurku i na stole. Kanał B mieści nadruki klawiatur. */
let texture: T.DataTexture | undefined
export function accessoryMap() {
  if (texture) return texture
  const w = 512,
    h = 256
  const pixels = new Uint8Array(w * h * 4).fill(255)
  const ink = legends(w, h)
  for (let i = 2; i < pixels.length; i += 4) pixels[i] = ink[i + 1]
  const { monitorZ, keyboardZ, lampX, lampZ, potX, potZ, cupX, cupZ, bookX, bookZ, bookYaw, padX, padZ } =
    station
  // Pole odległości od zaokrąglonego prostokąta. Przy promieniu równym
  // obu połowom wymiarów zostaje koło, np. pod doniczką.
  function reserve(channel: 0 | 1, width: number, depth: number, centerZ = 0) {
    return function imprint(
      x: number,
      z: number,
      rx: number,
      rz: number,
      r: number,
      spread: number,
      density: number,
      yaw = 0,
    ) {
      const cs = Math.cos(yaw),
        sn = Math.sin(yaw)
      const mx = Math.abs(rx * cs) + Math.abs(rz * sn) + spread * 2
      const mz = Math.abs(rz * cs) + Math.abs(rx * sn) + spread * 2
      const ix = (a: number) => Math.floor((a / width + 0.5) * w)
      const iz = (b: number) => Math.floor(((b - centerZ) / depth + 0.5) * h)
      const right = Math.min(w - 1, ix(x + mx)),
        bottom = Math.min(h - 1, iz(z + mz))
      for (let j = Math.max(0, iz(z - mz)); j <= bottom; j++) {
        const dz = ((j + 0.5) / h - 0.5) * depth + centerZ - z
        for (let i = Math.max(0, ix(x - mx)); i <= right; i++) {
          const dx = ((i + 0.5) / w - 0.5) * width - x
          const u = Math.max(0, Math.abs(cs * dx - sn * dz) - rx + r)
          const v = Math.max(0, Math.abs(sn * dx + cs * dz) - rz + r)
          const q = Math.max(0, Math.sqrt(u * u + v * v) - r) / spread
          const shade = density * (0.67 * Math.exp(-q * 4.62) + 0.33 * Math.exp(-q * q * 1.36))
          const k = (j * w + i) * 4 + channel
          pixels[k] = Math.round(pixels[k] * (1 - shade))
        }
      }
    }
  }
  const imprint = reserve(0, station.width, station.depth, station.centerZ)
  imprint(0, monitorZ - 0.019, 0.249, 0.176, 0.022, 0.109, 0.58)
  imprint(0, monitorZ, 0.555, 0.025, 0.023, 0.34, 0.188)
  imprint(0.04, monitorZ - 0.351, 0.064, 0.064, 0.064, 0.038, 0.49)
  imprint(0, keyboardZ + 0.002, 0.454, 0.17, 0.014, 0.078, 0.558)
  imprint(padX, padZ, 0.19, 0.226, 0.007, 0.038, 0.42)
  imprint(cupX, cupZ, 0.085, 0.085, 0.085, 0.112, 0.72)
  imprint(lampX, lampZ, 0.167, 0.167, 0.167, 0.096, 0.61)
  imprint(bookX, bookZ, 0.214, 0.166, 0.012, 0.082, 0.582, bookYaw)
  imprint(potX, potZ, 0.111, 0.111, 0.111, 0.14, 0.675)
  const meeting = reserve(1, conferenceTop.width, conferenceTop.depth)
  meeting(0, 0, 0.633, 0.071, 0.009, 0.071, 0.414)
  for (const d of [-1, 1])
    for (const x of [-1.5, -0.5, 0.5, 1.5]) {
      if (d * x < 0) meeting(x, 0.498 * d, 0.235, 0.148, 0.01, 0.063, 0.563, -0.124 * d)
      else meeting(x + 0.143, 0.521 * d, 0.068, 0.068, 0.068, 0.131, 0.743)
    }
  for (let i = 0; i < 7; i++)
    meeting((i - 3) * 0.286, i % 2 ? 0.264 : -0.255, 0.105, 0.089, 0.009, 0.041, 0.405, i * 0.424)
  meeting(-1.445, 0.024, 0.214, 0.166, 0.012, 0.082, 0.582, -0.115)
  meeting(1.473, -0.007, 0.122, 0.122, 0.122, 0.163, 0.774)
  texture = new T.DataTexture(pixels, w, h, T.RGBAFormat)
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
