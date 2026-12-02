import { useCallback, useEffect, useState } from 'react'
import { CalendarDays, Clock, UserRound } from 'lucide-react'
import { consultasApi, mensagemDeErro } from '../../lib/api'
import { daquiADiasIso, formatarHora, hojeIso } from '../../lib/format'
import { useToast } from '../../components/Toast'
import { Badge, Botao, Carregando, Cartao, Confirmacao, Vazio } from '../../components/ui'
import type { Consulta } from '../../types'

function diasDaSemana(): string[] {
  const hoje = new Date(`${hojeIso()}T12:00:00`)
  return Array.from({ length: 7 }, (_, indice) => {
    const data = new Date(hoje)
    data.setDate(hoje.getDate() + indice)
    return data.toISOString().slice(0, 10)
  })
}

function rotuloDia(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  })
}

export function SemanaVeterinario() {
  const { mostrar } = useToast()
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [cancelando, setCancelando] = useState<Consulta | null>(null)
  const [salvando, setSalvando] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const { data } = await consultasApi.listar(hojeIso(), daquiADiasIso(6))
      setConsultas(data)
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function confirmarCancelamento() {
    if (!cancelando) return
    setSalvando(true)
    try {
      await consultasApi.cancelar(cancelando.id, 'Cancelada pelo veterinário')
      mostrar('Consulta cancelada.', 'sucesso')
      setCancelando(null)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const dias = diasDaSemana()
  const porDia = new Map(dias.map((dia) => [dia, consultas.filter((c) => c.dataHora.slice(0, 10) === dia)]))

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-hair bg-white px-5 py-5">
        <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-brand-700 uppercase">
          <CalendarDays className="h-4 w-4" /> Agenda
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">Minha semana</h1>
        <p className="mt-1 text-sm text-muted">
          Seus próximos sete dias. Você pode cancelar consultas agendadas; a recepção continua
          responsável por aprovar novos pedidos.
        </p>
      </section>

      {erro && (
        <div role="alert" className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]">
          {erro}
        </div>
      )}

      {carregando ? (
        <Cartao>
          <Carregando texto="Carregando sua semana..." />
        </Cartao>
      ) : consultas.length === 0 ? (
        <Cartao>
          <Vazio
            titulo="Nenhuma consulta nos próximos sete dias"
            descricao="Quando a recepção aprovar um pedido, ele aparece aqui."
          />
        </Cartao>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {dias.map((dia) => {
            const doDia = porDia.get(dia) ?? []
            return (
              <Cartao key={dia}>
                <div className="flex items-center justify-between gap-3 border-b border-hair px-4 py-3">
                  <div>
                    <p className="text-[12.5px] font-semibold text-ink">{rotuloDia(dia)}</p>
                    <p className="text-[10.5px] text-muted">
                      {doDia.length === 1 ? '1 consulta' : `${doDia.length} consultas`}
                    </p>
                  </div>
                  <CalendarDays className="h-4 w-4 text-brand-600" aria-hidden="true" />
                </div>

                {doDia.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[11.5px] text-muted">
                    Sem consultas.
                  </p>
                ) : (
                  <ul className="divide-y divide-hair">
                    {doDia.map((consulta) => (
                      <li key={consulta.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                        <span className="inline-flex w-14 shrink-0 items-center justify-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-semibold text-brand-700">
                          <Clock className="h-3 w-3" /> {formatarHora(consulta.dataHora)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12.5px] font-medium text-ink">{consulta.animalNome}</p>
                          <p className="truncate text-[10.5px] text-muted">
                            <UserRound className="mr-1 inline h-3 w-3" /> {consulta.tutorNome}
                          </p>
                        </div>
                        <Badge tom={consulta.status === 'AGENDADA' ? 'verde' : 'azul'}>
                          {consulta.status}
                        </Badge>
                        {consulta.status === 'AGENDADA' && (
                          <Botao
                            variante="fantasma"
                            tamanho="pequeno"
                            onClick={() => setCancelando(consulta)}
                          >
                            Cancelar
                          </Botao>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Cartao>
            )
          })}
        </div>
      )}

      <Confirmacao
        aberto={!!cancelando}
        titulo="Cancelar consulta"
        mensagem={
          cancelando
            ? `Cancelar ${cancelando.animalNome} com ${cancelando.tutorNome} em ${rotuloDia(cancelando.dataHora.slice(0, 10))} às ${formatarHora(cancelando.dataHora)}? O horário será liberado.`
            : ''
        }
        onConfirmar={() => void confirmarCancelamento()}
        onCancelar={() => setCancelando(null)}
        carregando={salvando}
        rotuloConfirmar="Cancelar consulta"
      />
    </div>
  )
}
