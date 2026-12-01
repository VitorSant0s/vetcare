import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, Syringe } from 'lucide-react'
import { useToast } from '../../components/Toast'
import { animaisApi, consultasApi, mensagemDeErro } from '../../lib/api'
import { formatarData, formatarDataHora, formatarHora } from '../../lib/format'
import type { Animal, Consulta } from '../../types'
import { Badge, Botao, Campo, Carregando, Entrada, Modal } from '../../components/ui'

const SITUACAO = {
  AGENDADA: { nome: 'Agendada', tom: 'verde' as const },
  REALIZADA: { nome: 'Realizada', tom: 'azul' as const },
  CANCELADA: { nome: 'Cancelada', tom: 'vermelho' as const },
}

export function RecepcaoHistorico() {
  const { animalId } = useParams()
  const id = Number(animalId)
  const { mostrar } = useToast()

  const [animal, setAnimal] = useState<Animal | null>(null)
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [cancelando, setCancelando] = useState<Consulta | null>(null)
  const [motivo, setMotivo] = useState('')
  const [processando, setProcessando] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const [animalResp, consultasResp] = await Promise.all([
        animaisApi.buscar(id),
        consultasApi.porAnimal(id),
      ])
      setAnimal(animalResp.data)
      setConsultas(consultasResp.data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [id, mostrar])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function confirmarCancelamento() {
    if (!cancelando) return
    setProcessando(true)
    try {
      await consultasApi.cancelar(cancelando.id, motivo)
      mostrar('Consulta cancelada e horário liberado.')
      setCancelando(null)
      setMotivo('')
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setProcessando(false)
    }
  }

  const realizadas = consultas.filter((c) => c.status === 'REALIZADA')
  const canceladas = consultas.filter((c) => c.status === 'CANCELADA')
  const abertas = consultas.filter((c) => c.status === 'AGENDADA')
  const proxima = [...abertas].sort((a, b) => a.dataHora.localeCompare(b.dataHora))[0]
  const ultima = [...realizadas].sort((a, b) => b.dataHora.localeCompare(a.dataHora))[0]

  if (carregando) {
    return <Carregando texto="Carregando histórico..." />
  }

  return (
    <>
      <Link
        to="/recepcao"
        className="mb-3 inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[12px] text-muted transition-colors hover:bg-white hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Voltar
      </Link>

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-none font-bold tracking-[-0.03em]">
            {animal?.nome ?? 'Animal'}
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            {animal
              ? [animal.especie, animal.raca].filter(Boolean).join(', ')
              : 'Carregando dados'}
            {animal && ` · Tutor(a): ${animal.tutorNome}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            to="/recepcao/vacinas"
            className="flex h-9 items-center gap-2 rounded-lg border border-hair bg-white px-3 text-[12.5px] font-medium transition-colors hover:border-brand-300"
          >
            <Syringe className="h-4 w-4" /> Carteira de vacinação
          </Link>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Consultas', String(consultas.length)],
          ['Realizadas', String(realizadas.length)],
          ['Canceladas', String(canceladas.length)],
          ['Próxima', proxima ? formatarData(proxima.dataHora) : '—'],
        ].map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl border border-hair bg-white px-4 py-3">
            <p className="text-[11px] text-muted">{rotulo}</p>
            <p className="mt-0.5 text-[18px] font-semibold tabular">{valor}</p>
          </div>
        ))}
      </div>

      {ultima && (
        <p className="mb-3 text-[12px] text-muted">
          Última consulta realizada em {formatarDataHora(ultima.dataHora)} com{' '}
          {ultima.veterinarioNome}.
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)]">
        {consultas.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-[13.5px] font-medium">Nenhuma consulta registrada</p>
            <p className="mt-1 text-[12.5px] text-muted">
              As consultas deste animal aparecem aqui.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-hair-soft">
            {consultas.map((consulta) => {
              const situacao = SITUACAO[consulta.status]
              return (
                <li
                  key={consulta.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                >
                  <span className="w-[92px] flex-none text-[12.5px] font-medium tabular">
                    {formatarHora(consulta.dataHora)}
                  </span>
                  <span className="w-[104px] flex-none text-[12px] text-muted tabular">
                    {formatarData(consulta.dataHora)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px]">
                    {consulta.veterinarioNome}
                  </span>
                  <div className="flex items-center gap-2">
                    {consulta.status === 'AGENDADA' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelando(consulta)
                          setMotivo('')
                        }}
                        className="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-alerta transition-colors hover:bg-[#f8ecea]"
                      >
                        Cancelar
                      </button>
                    )}
                    <Badge tom={situacao.tom}>{situacao.nome}</Badge>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Modal
        aberto={!!cancelando}
        onFechar={() => setCancelando(null)}
        titulo="Cancelar consulta"
        descricao={
          cancelando
            ? `${cancelando.animalNome}, ${formatarDataHora(cancelando.dataHora)}, ${cancelando.veterinarioNome}`
            : undefined
        }
        largura="max-w-md"
      >
        <div className="space-y-4">
          <Campo label="Motivo do cancelamento (opcional)">
            <Entrada
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: tutor não compareceu"
              maxLength={300}
            />
          </Campo>
          <p className="rounded-lg border-l-[3px] border-atencao bg-[#faf1e2] px-3 py-2 text-[12.5px] text-[#6b4a05]">
            O horário ficará livre e a ação será registrada na auditoria.
          </p>
          <div className="flex justify-end gap-2">
            <Botao variante="contorno" onClick={() => setCancelando(null)}>
              Voltar
            </Botao>
            <Botao variante="perigo" onClick={confirmarCancelamento} carregando={processando}>
              <Ban className="h-4 w-4" /> Confirmar cancelamento
            </Botao>
          </div>
        </div>
      </Modal>
    </>
  )
}
