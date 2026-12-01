import { useEffect, type RefObject } from 'react'

/**
 * Prende o foco do teclado dentro de uma gaveta/diálogo aberto e devolve
 * o foco ao elemento anterior quando fecha.
 */
export function useTrappingFocus(aberto: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!aberto) return
    const anterior = document.activeElement as HTMLElement | null

    const focaveis = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((el) => el.offsetParent !== null)

    const timer = window.setTimeout(() => focaveis()[0]?.focus(), 0)

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key !== 'Tab') return
      const elementos = focaveis()
      if (elementos.length === 0) return
      const primeiro = elementos[0]
      const ultimo = elementos[elementos.length - 1]
      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault()
        primeiro.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('keydown', aoTeclar)
      anterior?.focus()
    }
  }, [aberto, ref])
}
