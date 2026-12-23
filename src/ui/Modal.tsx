import { useLayoutEffect, useRef, type ReactNode } from "react"
import { Close } from "./atoms"

export function Modal({
  title,
  children,
  close,
  className = "",
}: {
  title: string
  children: ReactNode
  close?: () => void
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // Zamknij okno przed usunięciem z DOM, żeby przeglądarka mogła oddać
  // fokus przyciskowi, który je otworzył.
  useLayoutEffect(() => {
    const d = ref.current!
    d.showModal()
    d.focus({ preventScroll: true })
    return () => d.close()
  }, [])
  return (
    <dialog
      className={"modal " + className}
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close?.()
      }}
    >
      <div className="modal-inside">
        {title && (
          <div className="split modal-title">
            <h2>{title}</h2>
            {close && <Close onClick={close} />}
          </div>
        )}
        {children}
      </div>
    </dialog>
  )
}
