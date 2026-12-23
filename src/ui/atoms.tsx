import type { ReactNode, ButtonHTMLAttributes, CSSProperties } from "react"
import { ChevronRight, Coffee, LockKeyhole, X } from "lucide-react"
import { torsoColors } from "../engine/profile"
import { coffeeURL, shirt } from "../data/labels"
import type { Person } from "../engine/types"
import mug from "./mug.svg?inline"

export function Logo() {
  return (
    <div className="logo" role="img" aria-label="Sprint Happens!">
      <img src={mug} alt="" draggable={false} />
      <div>
        <b>Sprint</b>
        <strong>Happens!</strong>
      </div>
    </div>
  )
}
export function Avatar({ person: p, size = 46 }: { person: Person; size?: number }) {
  const { id, profile } = p,
    long = p.cut === "długie",
    bob = p.cut === "bob",
    beard = profile ? profile.face === "beard" : p.cut === "broda",
    moustache = profile ? profile.face === "moustache" || beard : id === 0,
    skin = p.skin,
    hair = p.hair
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="20" fill={["#fff0c1", "#c5ecea", "#f9d5bf", "#e1dcf6"][id % 4]} />
      <g fill={hair}>
        {long && <rect x="11" y="13" width="42" height="51" rx="17" />}
        {bob && <rect x="8" y="11" width="48" height="42" rx="17" />}
        {p.cut === "kok" && <circle cx="27" cy="12" r="11" />}
        {p.cut === "kucyk" && <path d="M40 11q22-4 16 21t6 19Q46 56 44 31Z" />}
      </g>
      <path d="M7 68q3-23 25-23t25 23" fill={profile ? torsoColors[profile.torso] : shirt[p.role]} />
      <path d="M24 46h16q2 8-8 9t-8-9" fill={skin} />
      <g fill={skin}>
        <circle cx="13" cy="33" r="4.6" />
        <circle cx="51" cy="33" r="4.6" />
        <rect x="13.5" y="9.5" width="37" height="40" rx="16.5" />
      </g>
      {profile && p.cut === "krótkie" ? (
        <path
          d="M12 32Q4 28 9 21Q4 13 14 12Q14 5 23 7Q28 0 34 6Q43 1 46 10Q57 10 54 20Q60 28 51 32L47 21Q41 25 36 20Q30 26 25 20Q20 25 16 21Z"
          fill={hair}
        />
      ) : (
        p.cut !== "bez włosów" && (
          <path
            d={
              long || bob
                ? "M10 34C4 0 51-6 54 23l-2 17q-4 1-7-15l-9-8q-4 7-16 9l-7 13Z"
                : "M12 32q-6-9 0-16Q14 5 31 7q13 2 15-3 3 3 1 7 10 5 4 21l-4-10-4-3q-12 5-24 2l-4 11Z"
            }
            fill={hair}
          />
        )
      )}
      {beard && <path d="M13 33q4 8 17 6l12 1 9-7Q49 52 32 52T13 33" fill={hair} />}
      {profile?.face === "freckles" && (
        <path
          d="M19 36h.1m3 2h.1m3-2h.1m14 0h.1m3 2h.1m3-2h.1"
          stroke="#743c27"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      )}
      {[24, 40].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="32" rx="2.1" ry="2.65" fill="#211e27" />
          <path
            d={"M" + (x - 3) + " 27q3-1.6 6 0"}
            stroke={hair}
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
          {p.glasses && (
            <rect
              x={x - 6.3}
              y="28.4"
              width="12.6"
              height="9.6"
              rx="4"
              stroke="#233745"
              strokeWidth="1.7"
              fill="#fff"
              fillOpacity=".08"
            />
          )}
        </g>
      ))}
      {p.glasses && <path d="M30 31h4" stroke="#233745" strokeWidth="2" />}
      <path
        d="M28 41q4 3.5 8 0"
        stroke={beard ? "#ffeac9" : "#7e3c34"}
        strokeWidth="1.7"
        fill="none"
        strokeLinecap="round"
      />
      {moustache && <path d="M32 37q-3-3-9 2l-2-1q2 7 11 2 10 5 11-2l-2 1q-5-5-9-2" fill={hair} />}
      {(!profile || profile.torso === "hoodie") && (
        <path d="M26 56v6m12-6v6" stroke="#fff9ee" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  )
}
export function IconButton({
  label,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button aria-label={label} title={label} className={"icon-btn " + className} {...rest}>
      {children}
    </button>
  )
}
export function Close({ onClick, label = "Zamknij" }: { onClick: () => void; label?: string }) {
  return (
    <IconButton label={label} onClick={onClick}>
      <X size={20} />
    </IconButton>
  )
}
export function Locked() {
  return <LockKeyhole size={13} className="lock" aria-label="Zablokowane" />
}
export function Gauge({ value, tone = "mint", label }: { value: number; tone?: string; label: string }) {
  return (
    <div
      className={"gauge " + tone}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
    >
      <span style={{ width: Math.max(0, Math.min(value, 100)) + "%" }} />
    </div>
  )
}
export function Segments<T extends string>({
  items,
  active,
  onSelect,
}: {
  items: [T, ReactNode][]
  active: T
  onSelect: (t: T) => void
}) {
  return (
    <div className="segments">
      {items.map(([id, text]) => (
        <button key={id} data-guide={id} aria-pressed={id === active} onClick={() => onSelect(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}
export function Line({
  label,
  children,
  tone = "",
}: {
  label: ReactNode
  children: ReactNode
  tone?: string
}) {
  return (
    <div className="line">
      <span>{label}</span>
      <b className={tone}>{children}</b>
    </div>
  )
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h3>{title}</h3>
      {children}
    </section>
  )
}
export function Jump({
  icon,
  children,
  onClick,
  locked = false,
}: {
  icon: ReactNode
  children: ReactNode
  onClick: () => void
  locked?: boolean
}) {
  return (
    <button className="jump" onClick={onClick}>
      {icon}
      <span>{children}</span>
      {locked ? <Locked /> : <ChevronRight size={17} />}
    </button>
  )
}
export function CoffeeLink() {
  return (
    <a
      className="button yellow wide"
      href={coffeeURL}
      referrerPolicy="no-referrer"
      target="_blank"
      rel="noopener noreferrer"
    >
      <Coffee size={18} />
      Postaw mi kawę
    </a>
  )
}
export function Empty({
  icon,
  heading,
  children,
}: {
  icon: ReactNode
  heading: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <div>{icon}</div>
      <h3>{heading}</h3>
      {children}
    </div>
  )
}
export const roleStyle = (p: Person) => ({ "--role": shirt[p.role] }) as CSSProperties
