import type { Consulta, EtapaTriagem } from '../../types'

export type ColunaId = 'agendada' | EtapaTriagem

export const COLUNAS: { id: ColunaId; nome: string; cor: string }[] = [
  { id: 'agendada', nome: 'Agendada', cor: 'var(--color-estado-agendada)' },
  { id: 'CHEGOU', nome: 'Chegou', cor: 'var(--color-estado-chegou)' },
  { id: 'AGUARDANDO', nome: 'Aguardando', cor: 'var(--color-estado-aguardando)' },
  { id: 'ATENDENDO', nome: 'Atendendo', cor: 'var(--color-estado-atendendo)' },
  { id: 'PRONTO', nome: 'Realizada', cor: 'var(--color-estado-pronto)' },
]

export const PROXIMA: Record<ColunaId, { rotulo: string; etapa: EtapaTriagem } | null> = {
  agendada: { rotulo: 'Receber', etapa: 'CHEGOU' },
  CHEGOU: { rotulo: 'Triar', etapa: 'AGUARDANDO' },
  AGUARDANDO: { rotulo: 'Atender', etapa: 'ATENDENDO' },
  ATENDENDO: { rotulo: 'Dar alta', etapa: 'PRONTO' },
  PRONTO: null,
}

export const ETAPA_LABEL: Record<EtapaTriagem, string> = {
  CHEGOU: 'Na recepção',
  AGUARDANDO: 'Aguardando',
  ATENDENDO: 'Atendendo',
  PRONTO: 'Realizada',
}

/** Só consultas abertas têm etapa; realizadas e canceladas saem do quadro. */
export function colunaDe(consulta: Consulta): ColunaId | null {
  if (consulta.status !== 'AGENDADA') return null
  return consulta.etapa ?? 'agendada'
}

export function emMinutos(consulta: Consulta, agora: Date) {
  return Math.floor((agora.getTime() - new Date(consulta.dataHora).getTime()) / 60000)
}

/** Minutos desde a última mudança de etapa (ou desde o horário, se ainda não houve). */
export function minutosNaEtapa(consulta: Consulta, agora: Date) {
  const referencia = consulta.etapaEm ? new Date(consulta.etapaEm) : new Date(consulta.dataHora)
  return Math.max(0, Math.floor((agora.getTime() - referencia.getTime()) / 60000))
}

export function fatoDe(
  consulta: Consulta,
  coluna: ColunaId,
  agora: Date,
): { num: string; unid: string; tom: string } | null {
  if (coluna === 'agendada') {
    const atraso = emMinutos(consulta, agora)
    if (atraso > 0) {
      const tom = atraso > 20 ? 'late' : atraso > 10 ? 'warn' : ''
      if (atraso >= 120) {
        return { num: String(Math.round(atraso / 60)), unid: 'h de atraso', tom }
      }
      return { num: String(atraso), unid: 'min de atraso', tom }
    }
    const min = -atraso
    if (min >= 60) return { num: String(Math.round(min / 60)), unid: 'h para começar', tom: '' }
    return { num: String(min), unid: 'min para começar', tom: '' }
  }

  const min = minutosNaEtapa(consulta, agora)

  if (coluna === 'CHEGOU') {
    return {
      num: String(min),
      unid: 'min na recepção',
      tom: min > 20 ? 'late' : min > 10 ? 'warn' : '',
    }
  }
  if (coluna === 'AGUARDANDO') {
    return {
      num: String(min),
      unid: 'min de espera',
      tom: min > 20 ? 'late' : min > 10 ? 'warn' : '',
    }
  }
  if (coluna === 'ATENDENDO') return { num: String(min), unid: 'min de consulta', tom: '' }

  // Realizada é a última etapa: não há tempo a acompanhar, só a ficha para a alta.
  return null
}

/** "Dra. Camila Andrade" vira "Camila" no rodapé da ficha. */
export function nomeCurto(nome: string) {
  return nome.replace(/^Dra?\.\s*/i, '').split(' ')[0]
}

export function iso(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function primeiroDoMes(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}
