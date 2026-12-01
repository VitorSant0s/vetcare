import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, CalendarPlus, ChevronLeft, ChevronRight, FileText, RefreshCw, X } from 'lucide-react'
import { useToast } from '../../components/Toast'
import {
  animaisApi,
  configuracoesApi,
  consultasApi,
  mensagemDeErro,
  tutoresApi,
  veterinariosApi,
} from '../../lib/api'
import {
  formatarData,
  formatarDataHora,
  formatarHora,
  hojeIso,
  paraInputDateTime,
} from '../../lib/format'
import type { Animal, Consulta, EtapaTriagem, Tutor, Usuario } from '../../types'
import { useBuscaRecepcao } from '../../components/recepcao/LayoutRecepcao'
import { Ficha } from '../../components/agenda/Ficha'
import {
  COLUNAS,
  ETAPA_LABEL,
  colunaDe,
  iso,
  minutosNaEtapa,
  type ColunaId,
} from '../../components/agenda/etapas'
import { Badge, Botao, Campo, Carregando, Entrada, Modal, Selecao } from '../../components/ui'
import { useTrappingFocus } from '../../lib/useTrappingFocus'

export function RecepcaoDia() {
  const { mostrar } = useToast()
  const { termo } = useBuscaRecepcao()

  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [agora, setAgora] = useState(() => new Date())
  const [movendoId, setMovendoId] = useState<number | null>(null)
  const [arrastandoId, setArrastandoId] = useState<number | null>(null)
  const [colunaAlvo, setColunaAlvo] = useState<ColunaId | null>(null)
  const [detalhe, setDetalhe] = useState<Consulta | null>(null)
  const [novaAberta, setNovaAberta] = useState(false)
  const [diaSelecionado, setDiaSelecionado] = useState(hojeIso())
  const [cancelando, setCancelando] = useState<Consulta | null>(null)
  const [motivo, setMotivo] = useState('')
  const [processando, setProcessando] = useState(false)
  const [limiteEspera, setLimiteEspera] = useState(20)
  const arrastandoRef = useRef<number | null>(null)
  const painelRef = useRef<HTMLElement>(null)

  const hoje = hojeIso()
  const ehHoje = diaSelecionado === hoje
  const colDetalhe = detalhe ? colunaDe(detalhe) : null

  useTrappingFocus(!!detalhe, painelRef)

  const carregar = useCallback(async () => {
    try {
      const { data } = await consultasApi.listar(diaSelecionado, diaSelecionado)
      setConsultas(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [diaSelecionado, mostrar])

  useEffect(() => {
    carregar()
  }, [carregar])

  useEffect(() => {
    configuracoesApi
      .alertaEspera()
      .then(({ data }) => setLimiteEspera(data.minutos))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAgora(new Date())
      carregar()
    }, 60000)
    return () => window.clearInterval(timer)
  }, [carregar])

  const filtradas = useMemo(() => {
    const t = termo.trim().toLowerCase()
    if (!t) return consultas
    return consultas.filter(
      (c) =>
        c.animalNome.toLowerCase().includes(t) || c.tutorNome.toLowerCase().includes(t),
    )
  }, [consultas, termo])

  const abertas = filtradas.filter((c) => colunaDe(c) !== null)
  const naRecepcao = abertas.filter((c) => ['CHEGOU', 'AGUARDANDO'].includes(colunaDe(c)!)).length
  const emAtendimento = abertas.filter((c) => colunaDe(c) === 'ATENDENDO').length
  const acimaDoLimite = abertas.filter(
    (c) =>
      ['CHEGOU', 'AGUARDANDO'].includes(colunaDe(c)!) &&
      minutosNaEtapa(c, agora) > limiteEspera,
  ).length

  const realizadas = filtradas.filter((c) => c.status === 'REALIZADA').length
  const canceladas = filtradas.filter((c) => c.status === 'CANCELADA').length

  function mudarDia(delta: number) {
    const atual = new Date(`${diaSelecionado}T12:00:00`)
    atual.setDate(atual.getDate() + delta)
    setDiaSelecionado(iso(atual))
    setCarregando(true)
  }

  function podeCancelar(consulta: Consulta) {
    return consulta.status === 'AGENDADA'
  }

  async function confirmarCancelamento() {
    if (!cancelando) return
    setProcessando(true)
    try {
      await consultasApi.cancelar(cancelando.id, motivo)
      mostrar('Consulta cancelada e horário liberado.')
      setCancelando(null)
      setMotivo('')
      setDetalhe(null)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setProcessando(false)
    }
  }

  async function moverEtapa(consulta: Consulta, etapa: EtapaTriagem | null) {
    setMovendoId(consulta.id)
    try {
      await consultasApi.definirEtapa(consulta.id, etapa)
      await carregar()
      setDetalhe((atual) => (atual?.id === consulta.id ? { ...atual, etapa: etapa ?? null } : atual))
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setMovendoId(null)
    }
  }

  function aoSoltar(coluna: ColunaId) {
    const id = arrastandoRef.current
    const consulta = consultas.find((c) => c.id === id)
    setArrastandoId(null)
    setColunaAlvo(null)
    arrastandoRef.current = null
    if (!consulta || colunaDe(consulta) === coluna) return
    void moverEtapa(consulta, coluna === 'agendada' ? null : coluna)
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => mudarDia(-1)}
            aria-label="Dia anterior"
            className="grid h-8 w-8 place-items-center rounded-lg border border-hair bg-white transition-colors hover:border-brand-300"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={diaSelecionado}
            onChange={(e) => {
              if (!e.target.value) return
              setDiaSelecionado(e.target.value)
              setCarregando(true)
            }}
            aria-label="Escolher dia"
            className="h-8 rounded-lg border border-hair bg-white px-2 text-[12.5px] tabular"
          />
          <button
            type="button"
            onClick={() => mudarDia(1)}
            aria-label="Próximo dia"
            className="grid h-8 w-8 place-items-center rounded-lg border border-hair bg-white transition-colors hover:border-brand-300"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {!ehHoje && (
            <button
              type="button"
              onClick={() => {
                setDiaSelecionado(hoje)
                setCarregando(true)
              }}
              className="h-8 rounded-lg bg-brand-600 px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-brand-700"
            >
              Hoje
            </button>
          )}
        </div>

        <p className="text-[13px] tabular">
          <strong className="font-semibold">{filtradas.length}</strong>{' '}
          <span className="text-muted">
            {filtradas.length === 1 ? 'consulta' : 'consultas'}
            {ehHoje ? ' hoje' : ` em ${formatarData(diaSelecionado)}`}
          </span>
        </p>

        {ehHoje ? (
          <>
            <p className="text-[13px] tabular">
              <strong className="font-semibold">{naRecepcao}</strong>{' '}
              <span className="text-muted">na recepção</span>
            </p>
            <p className="text-[13px] tabular">
              <strong className="font-semibold">{emAtendimento}</strong>{' '}
              <span className="text-muted">em atendimento</span>
            </p>
            {acimaDoLimite > 0 && (
              <span className="rounded-full bg-[#faf1e2] px-2.5 py-0.5 text-[11.5px] font-medium text-[#6b4a05]">
                {acimaDoLimite} acima do limite
              </span>
            )}
          </>
        ) : (
          <>
            <p className="text-[13px] tabular">
              <strong className="font-semibold">{realizadas}</strong>{' '}
              <span className="text-muted">{realizadas === 1 ? 'realizada' : 'realizadas'}</span>
            </p>
            {canceladas > 0 && (
              <p className="text-[13px] tabular">
                <strong className="font-semibold">{canceladas}</strong>{' '}
                <span className="text-muted">{canceladas === 1 ? 'cancelada' : 'canceladas'}</span>
              </p>
            )}
          </>
        )}

        {termo && <span className="text-[11.5px] text-muted">filtrando por “{termo}”</span>}

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={carregar}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-hair bg-white px-2.5 text-[12px] text-muted transition-colors hover:border-brand-300 hover:text-ink"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Atualizar
          </button>
          <Botao onClick={() => setNovaAberta(true)}>
            <CalendarPlus className="h-4 w-4" /> Nova consulta
          </Botao>
        </div>
      </div>

      {carregando ? (
        <Carregando texto="Abrindo o dia..." />
      ) : ehHoje ? (
        <div className="grid gap-px overflow-hidden rounded-xl border border-hair bg-hair shadow-[0_1px_2px_rgba(38,48,44,0.04)] md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {COLUNAS.map((coluna) => {
            const itens = abertas.filter((c) => colunaDe(c) === coluna.id)
            return (
              <section
                key={coluna.id}
                data-estado={coluna.id}
                onDragOver={(e) => {
                  if (arrastandoId === null) return
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (colunaAlvo !== coluna.id) setColunaAlvo(coluna.id)
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setColunaAlvo((atual) => (atual === coluna.id ? null : atual))
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  aoSoltar(coluna.id)
                }}
                className={[
                  'flex min-w-0 flex-col transition-colors',
                  colunaAlvo === coluna.id ? 'bg-brand-50' : 'bg-board/70',
                ].join(' ')}
              >
                <header className="flex items-baseline gap-2 border-b border-hair-soft px-3 py-2.5">
                  <i
                    className="h-2 w-2 flex-none rounded-full"
                    style={{ background: coluna.cor }}
                    aria-hidden="true"
                  />
                  <span className="text-[11.5px] font-medium text-muted">{coluna.nome}</span>
                  <span className="ml-auto text-[22px] leading-none font-bold tracking-[-0.03em] tabular">
                    {itens.length}
                  </span>
                </header>

                <div className="flex min-h-[220px] flex-col gap-1.5 p-2">
                  {itens.length === 0 && (
                    <p className="px-1 py-3 text-[11px] text-[#8b928c]">Nenhuma ficha</p>
                  )}
                  {itens.map((consulta) => (
                    <Ficha
                      key={consulta.id}
                      consulta={consulta}
                      coluna={coluna.id}
                      agora={agora}
                      podeMover
                      movendo={movendoId === consulta.id}
                      onAbrir={() => setDetalhe(consulta)}
                      onMover={(etapa) => moverEtapa(consulta, etapa)}
                      onArrastarInicio={() => {
                        arrastandoRef.current = consulta.id
                        setArrastandoId(consulta.id)
                      }}
                      onArrastarFim={() => {
                        arrastandoRef.current = null
                        setArrastandoId(null)
                        setColunaAlvo(null)
                      }}
                    />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <TabelaDoDia
          consultas={filtradas}
          podeCancelar={podeCancelar}
          onAbrir={setDetalhe}
          onCancelar={(consulta) => {
            setCancelando(consulta)
            setMotivo('')
          }}
        />
      )}

      {detalhe && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-ink/15 backdrop-blur-[1px]"
            onClick={() => setDetalhe(null)}
            aria-hidden="true"
          />
          <aside
            ref={painelRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes de ${detalhe.animalNome}`}
            className="relative flex h-full w-full max-w-[380px] flex-col rounded-l-2xl border-l border-hair bg-white shadow-[-24px_0_60px_-40px_rgba(38,48,44,0.45)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-hair px-5 pt-4 pb-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-[23px] leading-tight font-bold tracking-[-0.025em]">
                  {detalhe.animalNome}
                </h2>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-muted">
                  {formatarDataHora(detalhe.dataHora)}
                  {detalhe.status === 'REALIZADA' ? (
                    <Badge tom="neutro">Realizada</Badge>
                  ) : detalhe.status === 'CANCELADA' ? (
                    <Badge tom="vermelho">Cancelada</Badge>
                  ) : colDetalhe && colDetalhe !== 'agendada' ? (
                    <Badge tom="ambar">{ETAPA_LABEL[colDetalhe]}</Badge>
                  ) : (
                    <Badge tom="neutro">Agendada</Badge>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetalhe(null)}
                className="grid h-7 w-7 flex-none place-items-center rounded-lg text-muted hover:bg-board"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <dl className="m-0">
                {[
                  ['Tutor', detalhe.tutorNome],
                  ['Veterinário', detalhe.veterinarioNome],
                  ['Horário', formatarHora(detalhe.dataHora)],
                  ['Observações', detalhe.observacoes || 'Nenhuma'],
                ].map(([rotulo, valor]) => (
                  <div
                    key={rotulo}
                    className="grid grid-cols-[100px_1fr] gap-2.5 border-b border-hair-soft py-2 text-[12.5px] last:border-0"
                  >
                    <dt className="text-[11.5px] text-muted">{rotulo}</dt>
                    <dd className="m-0">{valor}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <footer className="border-t border-hair px-5 py-3.5">
              {ehHoje && detalhe.status === 'AGENDADA' && (
                <>
                  <p className="mb-2 text-[10.5px] text-muted">Mover para</p>
                  <div className="grid grid-cols-2 gap-2">
                    {COLUNAS.filter((c) => c.id !== (colDetalhe ?? 'agendada')).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        disabled={movendoId === detalhe.id}
                        onClick={() => moverEtapa(detalhe, c.id === 'agendada' ? null : c.id)}
                        className="flex items-center gap-2 rounded-lg border border-hair px-2.5 py-2 text-left text-[12px] transition-colors hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-40"
                      >
                        <i
                          className="h-[3px] w-2 flex-none"
                          style={{ background: c.cor }}
                          aria-hidden="true"
                        />
                        {c.nome}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Link
                  to={`/recepcao/animais/${detalhe.animalId}/historico`}
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium underline underline-offset-2"
                >
                  <FileText className="h-3.5 w-3.5" /> Ver histórico
                </Link>

                {podeCancelar(detalhe) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelando(detalhe)
                      setMotivo('')
                    }}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-alerta underline underline-offset-2"
                  >
                    <Ban className="h-3.5 w-3.5" /> Cancelar consulta
                  </button>
                )}
              </div>
            </footer>
          </aside>
        </div>
      )}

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
              placeholder="Ex.: tutor pediu para remarcar"
              maxLength={300}
            />
          </Campo>
          <p className="rounded-lg border-l-[3px] border-atencao bg-[#faf1e2] px-3 py-2 text-[12.5px] text-[#6b4a05]">
            O horário ficará livre para um novo agendamento e a ação será registrada na auditoria.
          </p>
          <div className="flex justify-end gap-2">
            <Botao variante="contorno" onClick={() => setCancelando(null)}>
              Voltar
            </Botao>
            <Botao
              variante="perigo"
              onClick={confirmarCancelamento}
              carregando={processando}
            >
              Confirmar cancelamento
            </Botao>
          </div>
        </div>
      </Modal>

      <NovaConsultaRecepcao
        aberta={novaAberta}
        onFechar={() => setNovaAberta(false)}
        onCriada={() => {
          setNovaAberta(false)
          carregar()
        }}
      />
    </>
  )
}

function NovaConsultaRecepcao({
  aberta,
  onFechar,
  onCriada,
}: {
  aberta: boolean
  onFechar: () => void
  onCriada: () => void
}) {
  const { mostrar } = useToast()
  const [tutores, setTutores] = useState<Tutor[]>([])
  const [animais, setAnimais] = useState<Animal[]>([])
  const [veterinarios, setVeterinarios] = useState<Usuario[]>([])
  const [tutorId, setTutorId] = useState('')
  const [animalId, setAnimalId] = useState('')
  const [veterinarioId, setVeterinarioId] = useState('')
  const [dataHora, setDataHora] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberta) return
    const daquiUmaHora = new Date(Date.now() + 60 * 60 * 1000)
    setDataHora(paraInputDateTime(daquiUmaHora))
    setTutorId('')
    setAnimalId('')
    setAnimais([])
    setErro('')
    Promise.all([
      tutoresApi.listar(undefined, 0, 100),
      veterinariosApi.listar(),
    ])
      .then(([t, v]) => {
        setTutores(t.data.content)
        setVeterinarios(v.data)
        setVeterinarioId(v.data[0] ? String(v.data[0].id) : '')
      })
      .catch(() => setErro('Não foi possível carregar tutores e veterinários.'))
  }, [aberta])

  useEffect(() => {
    if (!tutorId) {
      setAnimais([])
      return
    }
    let ativo = true
    animaisApi
      .porTutor(Number(tutorId))
      .then(({ data }) => {
        if (ativo) setAnimais(data)
      })
      .catch(() => {
        if (ativo) setAnimais([])
      })
    return () => {
      ativo = false
    }
  }, [tutorId])

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (!tutorId || !animalId || !veterinarioId || !dataHora) {
      setErro('Preencha tutor, animal, veterinário e horário.')
      return
    }
    setSalvando(true)
    try {
      await consultasApi.criar({
        tutorId: Number(tutorId),
        animalId: Number(animalId),
        veterinarioId: Number(veterinarioId),
        dataHora: dataHora.length === 16 ? `${dataHora}:00` : dataHora,
      })
      mostrar('Consulta agendada.')
      onCriada()
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setSalvando(false)
    }
  }

  if (!aberta) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/25 p-0 sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nova consulta"
        className="w-full max-w-md rounded-t-2xl border border-hair bg-white p-5 shadow-[0_24px_60px_-30px_rgba(38,48,44,0.35)] sm:rounded-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-semibold tracking-[-0.02em]">Nova consulta</h2>
            <p className="mt-0.5 text-[12px] text-muted">
              Agende para hoje ou para os próximos dias.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-board"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={salvar} className="space-y-3.5" noValidate>
          <Campo label="Tutor" obrigatorio>
            <Selecao
              value={tutorId}
              onChange={(e) => {
                setTutorId(e.target.value)
                setAnimalId('')
              }}
            >
              <option value="">Selecione o tutor</option>
              {tutores.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </Selecao>
          </Campo>

          <Campo label="Animal" obrigatorio>
            <Selecao
              value={animalId}
              onChange={(e) => setAnimalId(e.target.value)}
              disabled={!tutorId}
            >
              <option value="">
                {!tutorId
                  ? 'Selecione primeiro o tutor'
                  : animais.length === 0
                    ? 'Nenhum animal para este tutor'
                    : 'Selecione o animal'}
              </option>
              {animais.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome}
                </option>
              ))}
            </Selecao>
          </Campo>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Campo label="Veterinário" obrigatorio>
              <Selecao value={veterinarioId} onChange={(e) => setVeterinarioId(e.target.value)}>
                <option value="">Selecione</option>
                {veterinarios.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo label="Data e horário" obrigatorio>
              <Entrada
                type="datetime-local"
                min={paraInputDateTime(new Date())}
                value={dataHora}
                onChange={(e) => setDataHora(e.target.value)}
              />
            </Campo>
          </div>

          {erro && (
            <div
              role="alert"
              className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
            >
              {erro}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Botao type="button" variante="contorno" onClick={onFechar}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={salvando}>
              Agendar consulta
            </Botao>
          </div>
        </form>
      </div>
    </div>
  )
}

function TabelaDoDia({
  consultas,
  podeCancelar,
  onAbrir,
  onCancelar,
}: {
  consultas: Consulta[]
  podeCancelar: (consulta: Consulta) => boolean
  onAbrir: (consulta: Consulta) => void
  onCancelar: (consulta: Consulta) => void
}) {
  if (consultas.length === 0) {
    return (
      <div className="rounded-xl border border-hair bg-white px-5 py-10 text-center">
        <p className="text-[13.5px] font-medium">Nenhuma consulta neste dia</p>
        <p className="mt-1 text-[12.5px] text-muted">
          Escolha outro dia ou agende uma nova consulta.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden overflow-x-auto rounded-xl border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)]">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr>
            {['Hora', 'Animal', 'Tutor', 'Veterinário', 'Situação', ''].map((rotulo) => (
              <th
                key={rotulo}
                className="border-b border-hair px-3.5 py-2.5 text-left text-[10.5px] font-medium whitespace-nowrap text-muted"
              >
                {rotulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {consultas.map((consulta) => {
            const situacao =
              consulta.status === 'REALIZADA'
                ? { nome: 'Realizada', tom: 'neutro' as const }
                : consulta.status === 'CANCELADA'
                  ? { nome: 'Cancelada', tom: 'vermelho' as const }
                  : consulta.etapa
                    ? { nome: ETAPA_LABEL[consulta.etapa], tom: 'ambar' as const }
                    : { nome: 'Agendada', tom: 'azul' as const }

            return (
              <tr
                key={consulta.id}
                onClick={() => onAbrir(consulta)}
                className="cursor-pointer transition-colors hover:bg-board/60"
              >
                <td className="border-b border-hair-soft px-3.5 py-2.5 tabular">
                  {formatarHora(consulta.dataHora)}
                </td>
                <td className="border-b border-hair-soft px-3.5 py-2.5 font-medium">
                  {consulta.animalNome}
                </td>
                <td className="border-b border-hair-soft px-3.5 py-2.5">{consulta.tutorNome}</td>
                <td className="border-b border-hair-soft px-3.5 py-2.5">
                  {consulta.veterinarioNome}
                </td>
                <td className="border-b border-hair-soft px-3.5 py-2.5">
                  <Badge tom={situacao.tom}>{situacao.nome}</Badge>
                </td>
                <td className="border-b border-hair-soft px-3.5 py-2.5 text-right">
                  {podeCancelar(consulta) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onCancelar(consulta)
                      }}
                      className="rounded-full px-2.5 py-1 text-[11.5px] font-medium text-alerta transition-colors hover:bg-[#f8ecea]"
                    >
                      Cancelar
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
