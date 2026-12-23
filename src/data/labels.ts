import type { Item, Role, Level } from "../engine/types"
import type { Job, NoJob } from "../engine/work"

export const roleNames: Record<Role, string> = {
  fe: "Frontend",
  be: "Backend",
  mobile: "Mobile",
  ops: "DevOps",
  qa: "QA",
  design: "Designer",
  pm: "PM",
  sm: "Scrum Master",
}
export const badge: Record<Role, string> = {
  fe: "FE",
  be: "BE",
  mobile: "Mob",
  ops: "Ops",
  qa: "QA",
  design: "UX",
  pm: "PM",
  sm: "SM",
}
export const fullRole: Record<Role, string> = {
  ...roleNames,
  fe: "Frontend Developer",
  be: "Backend Developer",
  mobile: "Mobile Developer",
  ops: "DevOps Engineer",
  qa: "Tester / QA",
  pm: "Project Manager",
}
export const levelsPL: Record<Level, string> = { junior: "Junior", mid: "Mid", senior: "Senior" }
export const shirt: Record<Role, string> = {
  fe: "#15978e",
  be: "#3974c6",
  mobile: "#eb8040",
  ops: "#5b647e",
  qa: "#9868bb",
  design: "#e45673",
  pm: "#b75043",
  sm: "#e0a51e",
}
export const itemNames: Record<Item, string> = {
  desk: "Stanowisko pracy",
  coffee: "Ekspres do kawy",
  couch: "Kanapa",
  plant: "Roślina",
  table: "Stół konferencyjny",
}
export const jobs: Record<Job | NoJob, string> = {
  noProject: "Brak przydziału do projektu",
  noDesk: "Brak biurka — nie może pracować",
  wrongRole: "Projekt nie ma pracy dla tej roli",
  complete: "Swoja część ukończona — brak pracy",
  noTests: "Brak pracy do testowania",
  away: "Poza stanowiskiem",
  exhausted: "Brak energii",
  interrupted: "Przerwa w pracy",
  code: "Pisze kod",
  repair: "Naprawia błędy",
  coordinate: "Koordynuje projekt",
  test: "Testuje",
  design: "Projektuje",
}
export const coffeeURL = "https://buycoffee.to/tmkznk"
export const coffeePitch = "Podoba ci się gra? Ten ekspres działa na wirtualnej kawie. Autor — na prawdziwej."
export const version = "1.4.0"
export const author = "tmkznk"
export const motto = "Małe biuro. Wielkie ambicje!"
export const pictures = ["./garaz.jpg", "./biuro.jpg", "./przeprowadzka.jpg", "./epilog.jpg"]
export const customer = "Mirek — usługi remontowe"
