import type { Consulta, EtapaTriagem } from '../../types'
import { formatarHora } from '../../lib/format'
import { COLUNAS, PROXIMA, fatoDe, nomeCurto, type ColunaId } from './etapas'

type Props = {
  consulta: Consulta
  coluna: ColunaId
  agora: Date
  podeMover: boolean
  movendo: boolean
  onAbrir: () => void
  onMover: (etapa: EtapaTriagem) => void
  onArrastarInicio?: () => void
  onArrastarFim?: () => void
}

/**
 * Ficha do quadro de triagem. É a mesma peça na Agenda interna e na tela da recepção.
 */
export function Ficha({
  consulta,
  coluna,
  agora,
  podeMover,
  movendo,
  onAbrir,
  onMover,
  onArrastarInicio,
  onArrastarFim,
}: Props) {
  const fato = fatoDe(consulta, coluna, agora)
  const proxima = PROXIMA[coluna]
  const cor = COLUNAS.find((c) => c.id === coluna)?.cor ?? 'var(--color-estado-agendada)'

  return (
    <article
      draggable={podeMover}
      onDragStart={(e) => {
        if (!podeMover) {
          e.preventDefault()
          return
        }
        e.dataTransfer.setData('text/plain', String(consulta.id))
        e.dataTransfer.effectAllowed = 'move'
        onArrastarInicio?.()
      }}
      onDragEnd={onArrastarFim}
      className={[
        'overflow-hidden rounded-lg border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)] transition-all',
        podeMover
          ? 'cursor-grab hover:border-brand-200 hover:shadow-[0_4px_12px_-6px_rgba(38,48,44,0.18)] active:cursor-grabbing'
          : '',
        movendo ? 'opacity-40' : '',
      ].join(' ')}
      style={{ borderTop: `3px solid ${cor}` }}
    >
      <button type="button" onClick={onAbrir} className="block w-full px-2.5 pt-2 text-left">
        {fato && (
          <span className="flex items-baseline gap-1.5">
            <span
              className={[
                'text-[19px] leading-none font-semibold tracking-[-0.025em] tabular',
                fato.tom === 'late' ? 'text-alerta' : fato.tom === 'warn' ? 'text-atencao' : '',
              ].join(' ')}
            >
              {fato.num}
            </span>
            <span className="truncate text-[10.5px] text-muted">{fato.unid}</span>
          </span>
        )}
        <span
          className={[
            'block truncate text-[15px] font-semibold tracking-[-0.01em]',
            fato ? 'mt-1.5' : 'mt-0.5',
          ].join(' ')}
        >
          {consulta.animalNome}
        </span>
        <span className="block truncate text-[12px] text-muted">{consulta.tutorNome}</span>
      </button>

      <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-hair-soft px-2.5 py-1.5">
        <span className="flex min-w-0 gap-1.5 text-[10.5px] text-muted tabular">
          <span>{formatarHora(consulta.dataHora)}</span>
          <span className="truncate">{nomeCurto(consulta.veterinarioNome)}</span>
        </span>
        {proxima && (
          <button
            type="button"
            disabled={movendo}
            onClick={() => onMover(proxima.etapa)}
            className="flex-none rounded-full px-2 py-0.5 text-[10.5px] font-medium text-brand-700 transition-colors hover:bg-brand-50 disabled:opacity-40"
          >
            {movendo ? 'Movendo...' : proxima.rotulo}
          </button>
        )}
      </div>
    </article>
  )
}
