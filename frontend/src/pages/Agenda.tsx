import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CalendarOff, ChevronLeft, ChevronRight, FileText, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import {
  animaisApi,
  bloqueiosApi,
  camposDeErro,
  consultasApi,
  mensagemDeErro,
  tutoresApi,
  veterinariosApi,
} from '../lib/api'
import {
  formatarData,
  formatarDataHora,
  formatarHora,
  hojeIso,
  paraInputDateTime,
} from '../lib/format'
import type { Animal, BloqueioAgenda, Consulta, EtapaTriagem, Tutor, Usuario } from '../types'
import { Botao, Campo, Carregando, Entrada, Modal, Selecao, Vazio } from '../components/ui'
import { AtendimentoModal } from '../components/AtendimentoModal'
import { Ficha } from '../components/agenda/Ficha'
import {
  COLUNAS,
  colunaDe,
  iso,
  primeiroDoMes,
  type ColunaId,
} from '../components/agenda/etapas'

const schema = z.object({
  tutorId: z.string().min(1, 'Selecione o tutor'),
  animalId: z.string().min(1, 'Selecione o animal'),
  veterinarioId: z.string().min(1, 'Selecione o veterinário'),
  dataHora: z.string().min(1, 'Informe a data e o horário'),
  observacoes: z.string().optional(),
})

type Formulario = z.infer<typeof schema>


const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

function amanhaAs9(): string {
  const data = new Date()
  data.setDate(data.getDate() + 1)
  data.setHours(9, 0, 0, 0)
  return paraInputDateTime(data)
}

export function Agenda() {
  const { usuario } = useAuth()
  const { mostrar } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const podeAgendar = usuario?.perfil !== 'VETERINARIO'

  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [mesRef, setMesRef] = useState(() => primeiroDoMes(new Date()))
  const [diaAberto, setDiaAberto] = useState<string | null>(null)
  const [modo, setModo] = useState<'quadro' | 'lista'>('quadro')
  const [veterinarioFiltro, setVeterinarioFiltro] = useState('')
  const [veterinarios, setVeterinarios] = useState<Usuario[]>([])
  const [tutores, setTutores] = useState<Tutor[]>([])
  const [animais, setAnimais] = useState<Animal[]>([])
  const [carregando, setCarregando] = useState(true)
  const [modalAberto, setModalAberto] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erroApi, setErroApi] = useState('')
  const [cancelando, setCancelando] = useState<Consulta | null>(null)
  const [motivoCancelamento, setMotivoCancelamento] = useState('')
  const [processandoCancelamento, setProcessandoCancelamento] = useState(false)
  const [atendendo, setAtendendo] = useState<Consulta | null>(null)
  const [detalhe, setDetalhe] = useState<Consulta | null>(null)
  const [bloqueios, setBloqueios] = useState<BloqueioAgenda[]>([])
  const [modalBloqueio, setModalBloqueio] = useState(false)
  const [dataBloqueio, setDataBloqueio] = useState(diaAberto ?? hojeIso())
  const [motivoBloqueio, setMotivoBloqueio] = useState('')
  const [erroBloqueio, setErroBloqueio] = useState('')
  const [salvandoBloqueio, setSalvandoBloqueio] = useState(false)
  const [movendoId, setMovendoId] = useState<number | null>(null)
  const [arrastandoId, setArrastarId] = useState<number | null>(null)
  const [colunaAlvo, setColunaAlvo] = useState<ColunaId | null>(null)

  const inicioMes = iso(primeiroDoMes(mesRef))
  const fimMes = iso(new Date(mesRef.getFullYear(), mesRef.getMonth() + 1, 0))
  const agora = new Date()
  const hoje = hojeIso()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Formulario>({
    resolver: zodResolver(schema),
    defaultValues: {
      tutorId: '',
      animalId: '',
      veterinarioId: '',
      dataHora: amanhaAs9(),
      observacoes: '',
    },
  })

  const tutorSelecionado = watch('tutorId')

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const { data } = await consultasApi.listar(
        inicioMes,
        fimMes,
        veterinarioFiltro ? Number(veterinarioFiltro) : undefined,
      )
      setConsultas(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [inicioMes, fimMes, veterinarioFiltro, mostrar])

  useEffect(() => {
    carregar()
  }, [carregar])

  const carregarBloqueios = useCallback(async () => {
    if (usuario?.perfil !== 'VETERINARIO') return
    try {
      const { data } = await bloqueiosApi.listar(inicioMes, fimMes)
      setBloqueios(data)
    } catch {
      setBloqueios([])
    }
  }, [usuario?.perfil, inicioMes, fimMes])

  useEffect(() => {
    carregarBloqueios()
  }, [carregarBloqueios])

  useEffect(() => {
    veterinariosApi
      .listar()
      .then(({ data }) => setVeterinarios(data))
      .catch(() => setVeterinarios([]))
  }, [])

  useEffect(() => {
    if (!tutorSelecionado) {
      setAnimais([])
      return
    }
    let ativo = true
    animaisApi
      .porTutor(Number(tutorSelecionado))
      .then(({ data }) => {
        if (ativo) setAnimais(data)
      })
      .catch(() => {
        if (ativo) setAnimais([])
      })
    return () => {
      ativo = false
    }
  }, [tutorSelecionado])

  const porDia = useMemo(() => {
    const mapa = new Map<string, Consulta[]>()
    for (const consulta of consultas) {
      const chave = consulta.dataHora.slice(0, 10)
      const lista = mapa.get(chave) ?? []
      lista.push(consulta)
      mapa.set(chave, lista)
    }
    for (const lista of mapa.values()) {
      lista.sort((a, b) => a.dataHora.localeCompare(b.dataHora))
    }
    return mapa
  }, [consultas])

  const celulas = useMemo(() => {
    const ano = mesRef.getFullYear()
    const mes = mesRef.getMonth()
    const primeiro = new Date(ano, mes, 1)
    const ultimo = new Date(ano, mes + 1, 0)
    const inicioGrade = new Date(ano, mes, 1 - primeiro.getDay())
    const total = Math.ceil((ultimo.getDate() + primeiro.getDay()) / 7) * 7

    return Array.from({ length: total }, (_, i) => {
      const data = new Date(inicioGrade.getFullYear(), inicioGrade.getMonth(), inicioGrade.getDate() + i)
      return {
        data,
        iso: iso(data),
        fora: data.getMonth() !== mes,
        hoje: iso(data) === hoje,
        fimDeSemana: data.getDay() === 0 || data.getDay() === 6,
      }
    })
  }, [mesRef, hoje])

  const consultasDoMes = consultas.length
  const consultasDeHoje = (porDia.get(hoje) ?? []).length
  const bloqueioDoDia = diaAberto ? bloqueios.find((b) => b.data === diaAberto) : undefined

  const consultasDoDia = useMemo(
    () => (diaAberto ? (porDia.get(diaAberto) ?? []) : []),
    [diaAberto, porDia],
  )

  async function abrirModal() {
    setErroApi('')
    reset({
      tutorId: '',
      animalId: '',
      veterinarioId: veterinarios[0] ? String(veterinarios[0].id) : '',
      dataHora: amanhaAs9(),
      observacoes: '',
    })
    setAnimais([])
    try {
      const { data } = await tutoresApi.listar(undefined, 0, 100)
      setTutores(data.content)
    } catch {
      setTutores([])
    }
    setModalAberto(true)
  }

  useEffect(() => {
    if (searchParams.get('nova') === '1' && podeAgendar) {
      abrirModal()
      const proximos = new URLSearchParams(searchParams)
      proximos.delete('nova')
      setSearchParams(proximos, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, podeAgendar])

  async function salvar(dados: Formulario) {
    setSalvando(true)
    setErroApi('')
    try {
      await consultasApi.criar({
        tutorId: Number(dados.tutorId),
        animalId: Number(dados.animalId),
        veterinarioId: Number(dados.veterinarioId),
        dataHora: dados.dataHora.length === 16 ? `${dados.dataHora}:00` : dados.dataHora,
        observacoes: dados.observacoes?.trim() || null,
      })
      mostrar('Consulta agendada com sucesso.')
      setModalAberto(false)
      await carregar()
    } catch (error) {
      setErroApi(mensagemDeErro(error))
      Object.entries(camposDeErro(error)).forEach(([campo, mensagem]) => {
        if (campo in schema.shape) {
          setError(campo as keyof Formulario, { message: mensagem })
        }
      })
    } finally {
      setSalvando(false)
    }
  }

  function podeAtender(consulta: Consulta): boolean {
    const perfilPermitido = usuario?.perfil === 'VETERINARIO' || usuario?.perfil === 'ADMINISTRADOR'
    return (
      perfilPermitido &&
      consulta.status === 'AGENDADA' &&
      new Date(consulta.dataHora) <= new Date(Date.now() + 30 * 60000)
    )
  }

  function podeMover(consulta: Consulta): boolean {
    if (consulta.status !== 'AGENDADA') return false
    if (usuario?.perfil === 'VETERINARIO') return consulta.veterinarioId === usuario.id
    return true
  }

  function podeCancelar(consulta: Consulta): boolean {
    return (
      (usuario?.perfil !== 'VETERINARIO' || consulta.veterinarioId === usuario?.id) &&
      consulta.status === 'AGENDADA'
    )
  }

  async function bloquearDia() {
    setErroBloqueio('')
    if (!motivoBloqueio.trim()) {
      setErroBloqueio('Informe o motivo do bloqueio.')
      return
    }
    setSalvandoBloqueio(true)
    try {
      const { data } = await bloqueiosApi.criar(dataBloqueio, motivoBloqueio.trim())
      mostrar(
        `Dia ${formatarData(dataBloqueio)} bloqueado. ${data.consultasCanceladas} consulta(s) cancelada(s).`,
      )
      setModalBloqueio(false)
      setMotivoBloqueio('')
      await Promise.all([carregar(), carregarBloqueios()])
    } catch (error) {
      setErroBloqueio(mensagemDeErro(error))
    } finally {
      setSalvandoBloqueio(false)
    }
  }

  async function desbloquearDia(data: string) {
    try {
      await bloqueiosApi.excluir(data)
      mostrar(`Dia ${formatarData(data)} desbloqueado.`)
      await carregarBloqueios()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    }
  }

  async function confirmarCancelamento() {
    if (!cancelando) return
    setProcessandoCancelamento(true)
    try {
      await consultasApi.cancelar(cancelando.id, motivoCancelamento)
      mostrar('Consulta cancelada e horário liberado.')
      setCancelando(null)
      setMotivoCancelamento('')
      setDetalhe(null)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setProcessandoCancelamento(false)
    }
  }

  async function moverEtapa(consulta: Consulta, etapa: EtapaTriagem | null) {
    setMovendoId(consulta.id)
    try {
      await consultasApi.definirEtapa(consulta.id, etapa)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setMovendoId(null)
    }
  }

  function mudarMes(delta: number) {
    setMesRef((atual) => new Date(atual.getFullYear(), atual.getMonth() + delta, 1))
    setDiaAberto(null)
  }

  const nomeMes = `${MESES[mesRef.getMonth()]} de ${mesRef.getFullYear()}`
  const colunaDetalhe = detalhe ? colunaDe(detalhe) : null

  return (
    <>
      {!diaAberto ? (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-[28px] leading-none font-bold tracking-[-0.035em] first-letter:uppercase">
                {nomeMes}
              </h1>
              <p className="mt-1.5 text-[12.5px] text-muted tabular">
                {consultasDoMes} {consultasDoMes === 1 ? 'consulta' : 'consultas'} no mês,{' '}
                {consultasDeHoje} hoje
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {usuario?.perfil !== 'VETERINARIO' && (
                <select
                  value={veterinarioFiltro}
                  onChange={(e) => setVeterinarioFiltro(e.target.value)}
                  aria-label="Filtrar por veterinário"
                  className="h-8 rounded-lg border border-hair bg-white px-2.5 text-[12.5px] text-ink transition-colors hover:border-brand-300"
                >
                  <option value="">Todos os veterinários</option>
                  {veterinarios.map((vet) => (
                    <option key={vet.id} value={vet.id}>
                      {vet.nome}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => mudarMes(-1)}
                aria-label="Mês anterior"
                className="grid h-8 w-8 place-items-center rounded-lg border border-hair bg-white transition-colors hover:border-brand-300"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setMesRef(primeiroDoMes(new Date()))}
                className="h-8 rounded-lg bg-brand-600 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-brand-700"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => mudarMes(1)}
                aria-label="Próximo mês"
                className="grid h-8 w-8 place-items-center border border-hair bg-white hover:border-ink"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              {podeAgendar && (
                <Botao className="ml-2" onClick={abrirModal}>
                  + Nova consulta
                </Botao>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-hair bg-hair shadow-[0_1px_2px_rgba(38,48,44,0.04)]">
            <div className="grid grid-cols-7 gap-px">
              {DIAS_CURTOS.map((dia) => (
                <span key={dia} className="bg-white px-3 py-2 text-[10.5px] font-medium text-muted">
                  {dia}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px">
              {celulas.map((celula) => {
                const itens = celula.fora ? [] : (porDia.get(celula.iso) ?? [])
                const contagem = new Map<ColunaId, number>()
                for (const item of itens) {
                  const c = colunaDe(item)
                  if (c) contagem.set(c, (contagem.get(c) ?? 0) + 1)
                }
                const bloqueado = bloqueios.some((b) => b.data === celula.iso)

                if (celula.fora) {
                  return (
                    <div key={celula.iso} className="min-h-[96px] bg-[#fafbf8] p-2">
                      <span className="grid h-6 w-6 place-items-center text-[13px] text-[#b0b8b3]">
                        {celula.data.getDate()}
                      </span>
                    </div>
                  )
                }

                return (
                  <button
                    key={celula.iso}
                    type="button"
                    onClick={() => {
                      setDiaAberto(celula.iso)
                      setModo(celula.iso === hojeIso() ? 'quadro' : 'lista')
                    }}
                    aria-label={`${celula.data.getDate()} de ${MESES[celula.data.getMonth()]}, ${itens.length} consultas`}
                    className={[
                      'group flex min-h-[96px] flex-col gap-1 bg-white p-2 text-left transition-colors hover:bg-brand-50/50',
                      celula.fimDeSemana ? 'bg-[#fbfcfa]' : '',
                    ].join(' ')}
                  >
                    <span className="flex items-center justify-between">
                      <span
                        className={[
                          'grid h-6 w-6 place-items-center rounded-full text-[12.5px] font-semibold tracking-[-0.02em] tabular',
                          celula.hoje ? 'bg-brand-600 text-white' : 'text-ink',
                        ].join(' ')}
                      >
                        {celula.data.getDate()}
                      </span>
                    </span>

                    <span className="text-[10.5px] text-muted tabular">
                      {itens.length} {itens.length === 1 ? 'consulta' : 'consultas'}
                    </span>

                    {itens.length > 0 && (
                      <span className="mt-0.5 flex h-[3px] w-full gap-px overflow-hidden rounded-full" aria-hidden="true">
                        {COLUNAS.map((coluna) => {
                          const n = contagem.get(coluna.id) ?? 0
                          return n > 0 ? (
                            <i
                              key={coluna.id}
                              style={{ background: coluna.cor, flex: n }}
                              className="block min-w-[2px]"
                            />
                          ) : null
                        })}
                      </span>
                    )}

                    {bloqueado && <span className="text-[10.5px] font-medium text-atencao">Bloqueado</span>}

                    <span className="mt-1 flex min-w-0 flex-col gap-0.5">
                      {itens.slice(0, 3).map((item) => (
                        <span
                          key={item.id}
                          className="truncate text-[10.5px] text-[#48504b]"
                        >
                          <b className="mr-1 font-semibold text-ink tabular">
                            {formatarHora(item.dataHora)}
                          </b>
                          {item.animalNome}
                        </span>
                      ))}
                      {itens.length > 3 && (
                        <span className="text-[10px] text-muted">mais {itens.length - 3}</span>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {carregando && <Carregando texto="Carregando consultas do mês..." />}
        </>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <button
                type="button"
                onClick={() => setDiaAberto(null)}
                className="mb-2 flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[12px] text-muted transition-colors hover:bg-white hover:text-ink"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Voltar ao mês
              </button>
              <h1 className="text-[26px] leading-none font-bold tracking-[-0.03em] first-letter:uppercase">
                {new Date(`${diaAberto}T12:00:00`).toLocaleDateString('pt-BR', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                })}
              </h1>
              <p className="mt-1.5 text-[12.5px] text-muted tabular">
                {consultasDoDia.length}{' '}
                {consultasDoDia.length === 1 ? 'consulta' : 'consultas'} neste dia
              </p>
            </div>

            <div className="flex items-center gap-4">
              {usuario?.perfil === 'VETERINARIO' && (
                <button
                  type="button"
                  onClick={() => {
                    setDataBloqueio(diaAberto)
                    setErroBloqueio('')
                    setModalBloqueio(true)
                  }}
                  className="text-[12px] font-medium text-muted hover:text-ink"
                >
                  Bloquear dia
                </button>
              )}
              <div className="flex gap-4">
                {(['quadro', 'lista'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModo(m)}
                    aria-pressed={modo === m}
                    className={[
                      'border-b-2 pb-1 text-[12.5px] font-medium transition-colors',
                      modo === m
                        ? 'border-ink text-ink'
                        : 'border-transparent text-muted hover:text-ink',
                    ].join(' ')}
                  >
                    {m === 'quadro' ? 'Quadro' : 'Lista'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {bloqueioDoDia && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border-l-[3px] border-atencao bg-[#faf1e2] px-3 py-2 text-[12.5px] text-[#6b4a05]">
              <span className="font-medium">Dia bloqueado:</span>
              <span className="min-w-0 flex-1">{bloqueioDoDia.motivo}</span>
              <button
                type="button"
                onClick={() => desbloquearDia(bloqueioDoDia.data)}
                className="font-medium underline underline-offset-2"
              >
                Desbloquear
              </button>
            </div>
          )}

          {modo === 'quadro' ? (
            <div className="grid gap-px overflow-hidden rounded-xl border border-hair bg-hair shadow-[0_1px_2px_rgba(38,48,44,0.04)] md:grid-cols-3 xl:grid-cols-5">
              {COLUNAS.map((coluna) => {
                const itens = consultasDoDia.filter((c) => colunaDe(c) === coluna.id)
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
                    onDragEnter={(e) => {
                      if (arrastandoId === null) return
                      e.preventDefault()
                      setColunaAlvo(coluna.id)
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setColunaAlvo((atual) => (atual === coluna.id ? null : atual))
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      const id = Number(e.dataTransfer.getData('text/plain'))
                      const consulta = consultasDoDia.find((c) => c.id === id)
                      const destino = coluna.id === 'agendada' ? null : coluna.id
                      setArrastarId(null)
                      setColunaAlvo(null)
                      if (consulta && podeMover(consulta) && colunaDe(consulta) !== coluna.id) {
                        void moverEtapa(consulta, destino)
                      }
                    }}
                    className={[
                      'flex min-w-0 flex-col transition-colors',
                      colunaAlvo === coluna.id
                        ? 'bg-brand-50 ring-2 ring-brand-300 ring-inset'
                        : 'bg-board/70',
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

                    <div className="flex min-h-[180px] flex-col gap-1.5 p-2">
                      {itens.length === 0 && (
                        <p className="px-1 py-2 text-[11px] text-[#8b928c]">Nenhuma consulta</p>
                      )}
                      {itens.map((consulta) => {
                        return (
                          <Ficha
                            key={consulta.id}
                            consulta={consulta}
                            coluna={coluna.id}
                            agora={agora}
                            podeMover={podeMover(consulta)}
                            movendo={movendoId === consulta.id}
                            onAbrir={() => setDetalhe(consulta)}
                            onMover={(etapa) => moverEtapa(consulta, etapa)}
                            onArrastarInicio={() => setArrastarId(consulta.id)}
                            onArrastarFim={() => {
                              setArrastarId(null)
                              setColunaAlvo(null)
                            }}
                          />
                        )
                      })}
                    </div>
                  </section>
                )
              })}
            </div>
          ) : carregando ? (
            <Carregando />
          ) : consultasDoDia.length === 0 ? (
            <div className="border border-hair bg-white">
              <Vazio
                titulo="Nenhuma consulta neste dia"
                descricao="Escolha outro dia no mês ou agende uma nova consulta."
                acao={
                  podeAgendar ? <Botao onClick={abrirModal}>Agendar consulta</Botao> : undefined
                }
              />
            </div>
          ) : (
            <div className="overflow-hidden overflow-x-auto rounded-xl border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)]">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr>
                    {['Hora', 'Animal', 'Tutor', 'Veterinário', 'Situação', ''].map((rotulo) => (
                      <th
                        key={rotulo}
                        className="border-b border-hair bg-white px-3.5 py-2.5 text-left text-[10.5px] font-medium whitespace-nowrap text-muted"
                      >
                        {rotulo}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {consultasDoDia.map((consulta) => (
                    <tr key={consulta.id} className="hover:bg-[#fafbf8]">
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
                        {consulta.status === 'AGENDADA'
                          ? (COLUNAS.find((c) => c.id === colunaDe(consulta))?.nome ?? 'Agendada')
                          : consulta.status === 'REALIZADA'
                            ? 'Realizada'
                            : 'Cancelada'}
                      </td>
                      <td className="border-b border-hair-soft px-3.5 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDetalhe(consulta)}
                          className="rounded-full px-2.5 py-1 text-[12px] font-medium text-brand-700 transition-colors hover:bg-brand-50"
                        >
                          Abrir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {carregando && modo === 'quadro' && <Carregando />}

          <div className="mt-3.5 flex flex-wrap items-center gap-4 border-t border-hair pt-3">
            {podeAgendar && <Botao onClick={abrirModal}>+ Nova consulta</Botao>}
            <ul className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
              {COLUNAS.map((coluna) => (
                <li key={coluna.id} className="flex items-center gap-1.5">
                  <i className="block h-[3px] w-2.5" style={{ background: coluna.cor }} />
                  {coluna.nome}
                </li>
              ))}
            </ul>
            <span className="ml-auto text-[11px] text-[#5c6460]">
              Arraste a ficha entre as colunas ou toque para abrir
            </span>
          </div>
        </>
      )}

      {detalhe && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-ink/15 backdrop-blur-[1px]"
            onClick={() => setDetalhe(null)}
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes de ${detalhe.animalNome}`}
            className="relative flex h-full w-full max-w-[390px] flex-col rounded-l-2xl border-l border-hair bg-white shadow-[-24px_0_60px_-40px_rgba(38,48,44,0.45)]"
          >
            <div
              className="border-b border-hair px-5 pt-4 pb-3.5"
              style={{
                borderTop: `4px solid ${
                  COLUNAS.find((c) => c.id === colunaDetalhe)?.cor ?? 'var(--color-ink)'
                }`,
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-[24px] leading-tight font-bold tracking-[-0.025em]">
                    {detalhe.animalNome}
                  </h2>
                  <p className="mt-1 text-[12px] text-muted">
                    {detalhe.status === 'AGENDADA'
                      ? (COLUNAS.find((c) => c.id === colunaDetalhe)?.nome ?? 'Agendada')
                      : detalhe.status === 'REALIZADA'
                        ? 'Realizada'
                        : 'Cancelada'}
                    , {formatarDataHora(detalhe.dataHora)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetalhe(null)}
                  className="grid h-7 w-7 flex-none place-items-center text-muted hover:text-ink"
                  aria-label="Fechar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              <dl className="m-0">
                {[
                  ['Tutor', detalhe.tutorNome],
                  ['Veterinário', detalhe.veterinarioNome],
                  ['Horário', formatarDataHora(detalhe.dataHora)],
                  ['Observações', detalhe.observacoes || 'Nenhuma'],
                  ['Motivo do cancelamento', detalhe.motivoCancelamento || '—'],
                ].map(([rotulo, valor]) => (
                  <div
                    key={rotulo}
                    className="grid grid-cols-[110px_1fr] gap-2.5 border-b border-hair-soft py-2 text-[12.5px] last:border-0"
                  >
                    <dt className="text-[11.5px] text-muted">{rotulo}</dt>
                    <dd className="m-0">{valor}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="border-t border-hair px-5 py-3.5">
              {detalhe.status === 'AGENDADA' ? (
                <>
                  <p className="mb-2 text-[10.5px] text-muted">Mover para</p>
                  <div className="grid grid-cols-2 gap-2">
                    {COLUNAS.filter((coluna) => coluna.id !== colunaDetalhe).map((coluna) => (
                      <button
                        key={coluna.id}
                        type="button"
                        disabled={movendoId === detalhe.id}
                        onClick={() =>
                          moverEtapa(detalhe, coluna.id === 'agendada' ? null : coluna.id)
                        }
                        className="flex items-center gap-2 rounded-lg border border-hair px-2.5 py-2 text-left text-[12px] transition-colors hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-40"
                      >
                        <i
                          className="h-[3px] w-2 flex-none"
                          style={{ background: coluna.cor }}
                          aria-hidden="true"
                        />
                        {coluna.nome}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-[12px] text-muted">
                  Consulta encerrada. Não é possível mover de etapa.
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-3">
                <Link
                  to={
                    usuario?.perfil === 'VETERINARIO'
                      ? `/veterinario/animais/${detalhe.animalId}/prontuario`
                      : `/animais/${detalhe.animalId}/prontuario`
                  }
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium underline underline-offset-2"
                >
                  <FileText className="h-3.5 w-3.5" /> Abrir prontuário
                </Link>
                {podeAtender(detalhe) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAtendendo(detalhe)
                      setDetalhe(null)
                    }}
                    className="text-[12px] font-medium underline underline-offset-2"
                  >
                    Registrar atendimento
                  </button>
                )}
                {podeCancelar(detalhe) && (
                  <button
                    type="button"
                    onClick={() => {
                      setCancelando(detalhe)
                      setMotivoCancelamento('')
                    }}
                    className="text-[12px] font-medium text-alerta underline underline-offset-2"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      <Modal
        aberto={modalAberto}
        onFechar={() => setModalAberto(false)}
        titulo="Nova consulta"
        descricao="Relacione animal, tutor, veterinário, data e horário."
      >
        <form onSubmit={handleSubmit(salvar)} className="space-y-4" noValidate>
          <Campo label="Tutor" erro={errors.tutorId?.message} obrigatorio>
            <Selecao {...register('tutorId', { onChange: () => setValue('animalId', '') })}>
              <option value="">Selecione o tutor</option>
              {tutores.map((tutor) => (
                <option key={tutor.id} value={tutor.id}>
                  {tutor.nome}
                </option>
              ))}
            </Selecao>
          </Campo>

          <Campo label="Animal" erro={errors.animalId?.message} obrigatorio>
            <Selecao {...register('animalId')} disabled={!tutorSelecionado}>
              <option value="">
                {tutorSelecionado
                  ? animais.length === 0
                    ? 'Nenhum animal para este tutor'
                    : 'Selecione o animal'
                  : 'Selecione primeiro o tutor'}
              </option>
              {animais.map((animal) => (
                <option key={animal.id} value={animal.id}>
                  {animal.nome}
                </option>
              ))}
            </Selecao>
          </Campo>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Veterinário" erro={errors.veterinarioId?.message} obrigatorio>
              <Selecao {...register('veterinarioId')}>
                <option value="">Selecione</option>
                {veterinarios.map((vet) => (
                  <option key={vet.id} value={vet.id}>
                    {vet.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo label="Data e horário" erro={errors.dataHora?.message} obrigatorio>
              <Entrada
                type="datetime-local"
                min={paraInputDateTime(new Date())}
                {...register('dataHora')}
              />
            </Campo>
          </div>

          <Campo label="Observações" erro={errors.observacoes?.message}>
            <Entrada placeholder="Opcional" {...register('observacoes')} />
          </Campo>

          {erroApi && (
            <div className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]">
              {erroApi}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Botao type="button" variante="contorno" onClick={() => setModalAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={salvando}>
              Agendar consulta
            </Botao>
          </div>
        </form>
      </Modal>

      <Modal
        aberto={!!cancelando}
        onFechar={() => setCancelando(null)}
        titulo="Cancelar consulta"
        descricao={
          cancelando
            ? `${cancelando.animalNome} · ${formatarDataHora(cancelando.dataHora)} · ${cancelando.veterinarioNome}`
            : undefined
        }
        largura="max-w-md"
      >
        <div className="space-y-4">
          <Campo label="Motivo do cancelamento (opcional)">
            <Entrada
              value={motivoCancelamento}
              onChange={(e) => setMotivoCancelamento(e.target.value)}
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
              carregando={processandoCancelamento}
            >
              Confirmar cancelamento
            </Botao>
          </div>
        </div>
      </Modal>

      <Modal
        aberto={modalBloqueio}
        onFechar={() => setModalBloqueio(false)}
        titulo="Bloquear dia de trabalho"
        descricao="As consultas agendadas nesse dia serão canceladas com o motivo informado."
        largura="max-w-md"
      >
        <div className="space-y-4">
          <Campo label="Data" obrigatorio>
            <Entrada
              type="date"
              min={hojeIso()}
              value={dataBloqueio}
              onChange={(e) => setDataBloqueio(e.target.value)}
            />
          </Campo>
          <Campo label="Motivo" obrigatorio>
            <Entrada
              value={motivoBloqueio}
              onChange={(e) => setMotivoBloqueio(e.target.value)}
              placeholder="Ex.: congresso, atestado, férias"
              maxLength={500}
            />
          </Campo>
          <div className="rounded-lg border-l-[3px] border-atencao bg-[#faf1e2] px-3 py-2 text-[12.5px] text-[#6b4a05]">
            As consultas do dia serão canceladas, liberadas da agenda e os tutores entrarão na fila de
            notificações.
          </div>
          {erroBloqueio && (
            <div className="border-l-[3px] border-alerta bg-[#f7eaea] px-3 py-2 text-[12.5px] text-[#7a2018]">
              {erroBloqueio}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Botao variante="contorno" onClick={() => setModalBloqueio(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={bloquearDia} carregando={salvandoBloqueio}>
              Bloquear dia
            </Botao>
          </div>
        </div>
      </Modal>

      <AtendimentoModal
        consulta={atendendo}
        onFechar={() => setAtendendo(null)}
        onSucesso={(animalId) => {
          setAtendendo(null)
          mostrar('Atendimento registrado e consulta concluída.')
          navigate(
            usuario?.perfil === 'VETERINARIO'
              ? `/veterinario/animais/${animalId}/prontuario`
              : `/animais/${animalId}/prontuario`,
          )
        }}
      />

      {!diaAberto && !carregando && consultas.length === 0 && (
        <div className="mt-4 flex items-center gap-3 border-l-[3px] border-hair bg-board px-3 py-2 text-[12.5px] text-muted">
          <CalendarOff className="h-3.5 w-3.5 flex-none" />
          Nenhuma consulta em {nomeMes}. Use “Nova consulta” para começar.
        </div>
      )}
    </>
  )
}
