import { useCallback, useEffect, useState } from 'react'
import { Clock, Copy, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { mensagemDeErro, veterinariosApi } from '../../lib/api'
import { useToast } from '../Toast'
import { Botao, Carregando } from '../ui'
import type { HorarioVeterinarioPayload } from '../../types'

const DIAS = [
  { id: 1, nome: 'Segunda' },
  { id: 2, nome: 'Terça' },
  { id: 3, nome: 'Quarta' },
  { id: 4, nome: 'Quinta' },
  { id: 5, nome: 'Sexta' },
  { id: 6, nome: 'Sábado' },
  { id: 7, nome: 'Domingo' },
]

const ABERTURA = 8 * 60
const FECHAMENTO = 18 * 60

function paraMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}

function validar(janelas: HorarioVeterinarioPayload[]): string | null {
  for (const janela of janelas) {
    if (!janela.inicio || !janela.fim) return 'Preencha início e fim de todas as janelas.'
    const inicio = paraMinutos(janela.inicio)
    const fim = paraMinutos(janela.fim)
    if (inicio >= fim) return 'O horário final deve ser posterior ao inicial.'
    if (inicio % 30 !== 0 || fim % 30 !== 0) {
      return 'Use horários múltiplos de 30 minutos.'
    }
    if (inicio < ABERTURA || fim > FECHAMENTO) {
      return 'Os horários devem ficar entre 08:00 e 18:00.'
    }
    if (fim - inicio < 30) return 'Cada janela precisa ter ao menos 30 minutos.'
  }
  for (const dia of DIAS) {
    const doDia = janelas
      .filter((j) => j.diaSemana === dia.id)
      .sort((a, b) => paraMinutos(a.inicio) - paraMinutos(b.inicio))
    for (let i = 1; i < doDia.length; i += 1) {
      if (paraMinutos(doDia[i].inicio) < paraMinutos(doDia[i - 1].fim)) {
        return `As janelas de ${dia.nome.toLowerCase()} se sobrepõem.`
      }
    }
  }
  return null
}

type Props = {
  veterinarioId: number
  nome: string
  onSaved?: () => void
}

export function EditorHorarios({ veterinarioId, nome, onSaved }: Props) {
  const { mostrar } = useToast()
  const [janelas, setJanelas] = useState<HorarioVeterinarioPayload[]>([])
  const [usaPadrao, setUsaPadrao] = useState(true)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await veterinariosApi.horarios(veterinarioId)
      setUsaPadrao(data.usaPadrao)
      setJanelas(
        data.janelas.map((janela) => ({
          diaSemana: janela.diaSemana,
          inicio: janela.inicio,
          fim: janela.fim,
          ativo: true,
        })),
      )
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setCarregando(false)
    }
  }, [veterinarioId])

  useEffect(() => {
    void carregar()
  }, [carregar])

  function adicionar(diaSemana: number) {
    setErro('')
    setJanelas((atuais) => [
      ...atuais,
      { diaSemana, inicio: '08:00', fim: '12:00', ativo: true },
    ])
  }

  function alterar(diaSemana: number, indice: number, campo: 'inicio' | 'fim', valor: string) {
    setErro('')
    setJanelas((atuais) =>
      atuais.map((janela, posicao) => {
        if (posicao !== indice || janela.diaSemana !== diaSemana) return janela
        return { ...janela, [campo]: valor }
      }),
    )
  }

  function remover(diaSemana: number, indice: number) {
    setErro('')
    setJanelas((atuais) =>
      atuais.filter((janela, posicao) => posicao !== indice || janela.diaSemana !== diaSemana),
    )
  }

  function copiarSegunda() {
    const segunda = janelas.filter((janela) => janela.diaSemana === 1)
    if (segunda.length === 0) {
      setErro('Cadastre ao menos uma janela na segunda-feira para copiar.')
      return
    }
    setErro('')
    setJanelas((atuais) => [
      ...atuais.filter((janela) => janela.diaSemana !== 2 && janela.diaSemana !== 3 &&
        janela.diaSemana !== 4 && janela.diaSemana !== 5),
      ...[2, 3, 4, 5].flatMap((dia) =>
        segunda.map((janela) => ({ ...janela, diaSemana: dia })),
      ),
    ])
  }

  async function salvar(novasJanelas: HorarioVeterinarioPayload[], padrao: boolean) {
    const problema = validar(novasJanelas)
    if (problema) {
      setErro(problema)
      return
    }
    setSalvando(true)
    setErro('')
    try {
      const { data } = await veterinariosApi.salvarHorarios(veterinarioId, novasJanelas)
      setUsaPadrao(data.usaPadrao)
      setJanelas(
        data.janelas.map((janela) => ({
          diaSemana: janela.diaSemana,
          inicio: janela.inicio,
          fim: janela.fim,
          ativo: true,
        })),
      )
      mostrar(padrao ? 'Horário padrão restaurado.' : 'Horários salvos.', 'sucesso')
      onSaved?.()
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setSalvando(false)
    }
  }

  if (carregando) return <Carregando texto="Carregando horários..." />

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
            <Clock className="h-4 w-4 text-brand-600" /> Disponibilidade semanal
          </p>
          <p className="mt-1 text-[11.5px] text-muted">
            {nome} · slots de 30 minutos, entre 08:00 e 18:00.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Botao variante="contorno" tamanho="pequeno" onClick={copiarSegunda}>
            <Copy className="h-3.5 w-3.5" /> Copiar segunda
          </Botao>
          <Botao
            variante="contorno"
            tamanho="pequeno"
            onClick={() => void salvar([], true)}
            carregando={salvando}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Usar padrão
          </Botao>
        </div>
      </div>

      {usaPadrao && janelas.length === 0 && (
        <div className="rounded-lg border border-hair bg-board px-3 py-2 text-[11.5px] text-muted">
          Nenhuma janela cadastrada. A agenda usa o padrão da clínica, 08:00–18:00.
          Ao salvar a primeira janela, os dias sem janela ficam indisponíveis.
        </div>
      )}

      {erro && (
        <div
          role="alert"
          className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12px] text-[#8e4a3f]"
        >
          {erro}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {DIAS.map((dia) => {
          const doDia = janelas
            .map((janela, indice) => ({ janela, indice }))
            .filter(({ janela }) => janela.diaSemana === dia.id)
          return (
            <div key={dia.id} className="rounded-xl border border-hair bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold text-ink">{dia.nome}</p>
                <button
                  type="button"
                  onClick={() => adicionar(dia.id)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Janela
                </button>
              </div>

              {doDia.length === 0 ? (
                <p className="mt-2 text-[11px] text-muted">Sem atendimento.</p>
              ) : (
                <div className="mt-2 space-y-2">
                  {doDia.map(({ janela, indice }) => (
                    <div key={`${dia.id}-${indice}`} className="flex items-center gap-1.5">
                      <input
                        type="time"
                        step={1800}
                        value={janela.inicio}
                        onChange={(e) => alterar(dia.id, indice, 'inicio', e.target.value)}
                        aria-label={`Início de ${dia.nome}`}
                        className="min-w-0 flex-1 rounded-lg border border-hair px-2 py-1.5 text-[12px] text-ink focus:border-brand-500 focus:outline-none"
                      />
                      <span className="text-[11px] text-muted">até</span>
                      <input
                        type="time"
                        step={1800}
                        value={janela.fim}
                        onChange={(e) => alterar(dia.id, indice, 'fim', e.target.value)}
                        aria-label={`Fim de ${dia.nome}`}
                        className="min-w-0 flex-1 rounded-lg border border-hair px-2 py-1.5 text-[12px] text-ink focus:border-brand-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => remover(dia.id, indice)}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[#f8ecea] hover:text-alerta"
                        aria-label={`Remover janela de ${dia.nome}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="flex justify-end">
        <Botao onClick={() => void salvar(janelas, false)} carregando={salvando}>
          Salvar horários
        </Botao>
      </div>
    </div>
  )
}
