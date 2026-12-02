import { useCallback, useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Copy, QrCode, RefreshCw, Search, Wallet, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useToast } from '../../components/Toast'
import { consultasApi, mensagemDeErro, pagamentosApi, tutoresApi, veterinariosApi } from '../../lib/api'
import {
  formatarCpf,
  formatarData,
  formatarDataHora,
  formatarHora,
  formatarMoeda,
  hojeIso,
  normalizarBusca,
} from '../../lib/format'
import type {
  ConfiguracaoPagamentoVeterinario,
  Consulta,
  FormaPagamento,
  Pagamento,
  PixCobranca,
  Tutor,
} from '../../types'
import { Badge, Botao, Campo, Carregando, Entrada, Modal, Selecao } from '../../components/ui'
import { ETAPA_LABEL } from '../../components/agenda/etapas'

const formas = [
  ['PIX', 'Pix'],
  ['DINHEIRO', 'Dinheiro'],
  ['CARTAO_CREDITO', 'Cartão de crédito'],
  ['CARTAO_DEBITO', 'Cartão de débito'],
  ['CONVENIO', 'Convênio'],
] as const

export function RecepcaoFinanceiro() {
  const { mostrar } = useToast()
  const [termo, setTermo] = useState('')
  const [resultados, setResultados] = useState<Tutor[]>([])
  const [buscando, setBuscando] = useState(false)
  const [tutor, setTutor] = useState<Tutor | null>(null)
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([])
  const [carregando, setCarregando] = useState(false)
  const [selecionada, setSelecionada] = useState<Consulta | null>(null)
  const [valor, setValor] = useState('')
  const [forma, setForma] = useState<FormaPagamento>('PIX')
  const [data, setData] = useState(hojeIso())
  const [observacoes, setObservacoes] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [ultimo, setUltimo] = useState<Pagamento | null>(null)
  const [filtro, setFiltro] = useState<'abertas' | 'pagas' | 'todas'>('abertas')
  const [configPagamento, setConfigPagamento] = useState<ConfiguracaoPagamentoVeterinario | null>(null)
  const [pix, setPix] = useState<PixCobranca | null>(null)
  const [qrAberto, setQrAberto] = useState(false)
  const [carregandoPix, setCarregandoPix] = useState(false)
  const [erroPix, setErroPix] = useState('')

  // busca de tutor por nome, CPF ou e-mail
  useEffect(() => {
    if (tutor || termo.trim().length < 2) {
      setResultados([])
      return
    }
    let ativo = true
    setBuscando(true)
    const timer = window.setTimeout(() => {
      tutoresApi
        .listar(normalizarBusca(termo), 0, 8)
        .then(({ data }) => {
          if (ativo) setResultados(data.content)
        })
        .catch(() => {
          if (ativo) setResultados([])
        })
        .finally(() => {
          if (ativo) setBuscando(false)
        })
    }, 300)
    return () => {
      ativo = false
      window.clearTimeout(timer)
    }
  }, [termo, tutor])

  const pagos = useMemo(() => {
    const set = new Set<number>()
    for (const pagamento of pagamentos) {
      if (pagamento.consultaId) set.add(pagamento.consultaId)
    }
    return set
  }, [pagamentos])

  const carregarDados = useCallback(async (tutorId: number) => {
    const inicio = `${Number(hojeIso().slice(0, 4)) - 2}-01-01`
    const [consultasResp, pagamentosResp] = await Promise.all([
      consultasApi.porTutor(tutorId),
      pagamentosApi.listar(inicio, hojeIso()),
    ])
    const abertas = consultasResp.data.filter((c) => c.status !== 'CANCELADA')
    setConsultas(abertas)
    setPagamentos(pagamentosResp.data)
    setSelecionada((atual) =>
      atual ? (abertas.find((c) => c.id === atual.id) ?? null) : null,
    )
  }, [])

  async function selecionarTutor(escolhido: Tutor) {
    setTutor(escolhido)
    setTermo('')
    setResultados([])
    setSelecionada(null)
    setUltimo(null)
    setCarregando(true)
    try {
      await carregarDados(escolhido.id)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    if (!tutor) return
    const timer = window.setInterval(() => {
      void carregarDados(tutor.id).catch(() => {})
    }, 30000)
    const aoFocar = () => {
      void carregarDados(tutor.id).catch(() => {})
    }
    window.addEventListener('focus', aoFocar)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', aoFocar)
    }
  }, [tutor, carregarDados])

  function trocarTutor() {
    setTutor(null)
    setConsultas([])
    setPagamentos([])
    setSelecionada(null)
    setUltimo(null)
    setErro('')
    setValor('')
  }

  const visiveis = useMemo(
    () =>
      consultas.filter((consulta) => {
        if (filtro === 'todas') return true
        if (filtro === 'pagas') return pagos.has(consulta.id)
        return !pagos.has(consulta.id)
      }),
    [consultas, filtro, pagos],
  )

  function situacaoDe(consulta: Consulta, paga: boolean) {
    if (paga) return { nome: 'Pago', tom: 'verde' as const }
    if (consulta.etapa) return { nome: ETAPA_LABEL[consulta.etapa], tom: 'ambar' as const }
    if (consulta.status === 'REALIZADA') return { nome: 'Realizada', tom: 'neutro' as const }
    return { nome: 'Agendada', tom: 'azul' as const }
  }

  const pagamentoSelecionado = selecionada
    ? pagamentos.find((p) => p.consultaId === selecionada.id)
    : undefined

  useEffect(() => {
    if (!selecionada) {
      setConfigPagamento(null)
      setPix(null)
      setErroPix('')
      return
    }
    let ativo = true
    setConfigPagamento(null)
    setPix(null)
    setErroPix('')
    veterinariosApi
      .configuracaoPagamento(selecionada.veterinarioId)
      .then(({ data }) => {
        if (ativo) setConfigPagamento(data)
      })
      .catch(() => {
        if (ativo) setConfigPagamento(null)
      })
    return () => {
      ativo = false
    }
  }, [selecionada])

  const todosMetodos = formas.map(([valorForma]) => valorForma) as FormaPagamento[]
  const metodosDisponiveis = (configPagamento?.metodos?.length
    ? configPagamento.metodos
    : todosMetodos
  ).filter((metodo) => metodo !== 'PIX' || configPagamento === null || configPagamento.pixAtivo)
  const pixDisponivel = Boolean(configPagamento?.pixAtivo && configPagamento.pixChave)

  useEffect(() => {
    if (metodosDisponiveis.length > 0 && !metodosDisponiveis.includes(forma)) {
      setForma(metodosDisponiveis[0])
    }
  }, [forma, metodosDisponiveis])

  function valorNumerico() {
    return Number(valor.replace(/\./g, '').replace(',', '.'))
  }

  async function abrirPix() {
    if (!selecionada) return
    const numero = valorNumerico()
    if (!Number.isFinite(numero) || numero <= 0) {
      setErroPix('Informe um valor maior que zero para gerar o QR Code.')
      return
    }
    setErroPix('')
    setCarregandoPix(true)
    try {
      const { data } = await pagamentosApi.pix(selecionada.id, numero)
      setPix(data)
      setQrAberto(true)
    } catch (error) {
      setErroPix(mensagemDeErro(error))
    } finally {
      setCarregandoPix(false)
    }
  }

  async function copiarPix() {
    if (!pix) return
    try {
      await navigator.clipboard.writeText(pix.payload)
      mostrar('Código Pix copiado.', 'sucesso')
    } catch {
      mostrar('Não foi possível copiar automaticamente. Selecione o código.', 'erro')
    }
  }

  const selecionarConsulta = useCallback((consulta: Consulta) => {
    setSelecionada(consulta)
    setUltimo(null)
    setErro('')
  }, [])

  async function registrarPagamento(evento: React.FormEvent) {
    evento.preventDefault()
    if (!tutor || !selecionada) {
      setErro('Selecione a consulta que está sendo paga.')
      return
    }
    const numero = Number(valor.replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(numero) || numero <= 0) {
      setErro('Informe um valor maior que zero.')
      return
    }
    if (data > hojeIso()) {
      setErro('A data do pagamento não pode estar no futuro.')
      return
    }
    setErro('')
    setSalvando(true)
    try {
      const { data: pago } = await pagamentosApi.criar({
        tutorId: tutor.id,
        consultaId: selecionada.id,
        valor: numero,
        formaPagamento: forma,
        dataPagamento: data,
        status: 'PAGO',
        observacoes: observacoes.trim() || null,
      })
      mostrar('Pagamento registrado.')
      setUltimo(pago)
      setPagamentos((atual) => [pago, ...atual])
      setSelecionada(null)
      setValor('')
      setObservacoes('')
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <div className="mb-4">
        <h1 className="text-[26px] leading-none font-bold tracking-[-0.03em]">Caixa</h1>
        <p className="mt-1.5 text-[12.5px] text-muted">
          Busque o tutor, confirme o CPF e registre o pagamento da consulta.
        </p>
      </div>

      {!tutor ? (
        <div className="max-w-xl">
          <div className="relative">
            <label className="flex h-11 items-center gap-2 rounded-xl border border-hair bg-white px-3.5 shadow-[0_1px_2px_rgba(38,48,44,0.04)] focus-within:border-brand-500">
              <Search className="h-4 w-4 flex-none text-muted" aria-hidden="true" />
              <input
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
                placeholder="Buscar tutor por nome ou CPF"
                aria-label="Buscar tutor por nome ou CPF"
                autoFocus
                className="w-full border-0 bg-transparent text-[14px] outline-none placeholder:text-[#76817c]"
              />
              {buscando && <span className="text-[11px] text-muted">buscando…</span>}
            </label>

            {resultados.length > 0 && (
              <ul className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-xl border border-hair bg-white shadow-[0_16px_40px_-24px_rgba(38,48,44,0.45)]">
                {resultados.map((encontrado) => (
                  <li key={encontrado.id}>
                    <button
                      type="button"
                      onClick={() => selecionarTutor(encontrado)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-board"
                    >
                      <span className="text-[13.5px] font-medium">{encontrado.nome}</span>
                      <span className="text-[12px] text-muted tabular">
                        {formatarCpf(encontrado.cpf)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {termo.trim().length >= 2 && !buscando && resultados.length === 0 && (
              <p className="mt-3 text-[12.5px] text-muted">Nenhum tutor encontrado.</p>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hair bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] text-muted">Tutor confirmado</p>
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[18px] font-semibold tracking-[-0.02em]">{tutor.nome}</span>
                <span className="text-[13px] text-muted tabular">CPF {formatarCpf(tutor.cpf)}</span>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void carregarDados(tutor.id).catch(() => {})}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-hair px-2.5 text-[12px] text-muted transition-colors hover:border-brand-300 hover:text-ink"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Atualizar
              </button>
              <button
                type="button"
                onClick={trocarTutor}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-hair px-2.5 text-[12px] text-muted transition-colors hover:border-brand-300 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" /> Trocar tutor
              </button>
            </div>
          </div>

          {carregando ? (
            <Carregando texto="Carregando consultas do tutor..." />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
              <section className="overflow-hidden rounded-xl border border-hair bg-white">
                <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hair px-4 py-2.5">
                  <div>
                    <h2 className="text-[13px] font-semibold">Consultas do tutor</h2>
                    <p className="text-[11px] text-muted">Escolha a consulta que está sendo paga.</p>
                  </div>
                  <div className="flex gap-1" role="group" aria-label="Filtrar consultas">
                    {(
                      [
                        ['abertas', 'Em aberto'],
                        ['pagas', 'Pagas'],
                        ['todas', 'Todas'],
                      ] as const
                    ).map(([chave, rotulo]) => (
                      <button
                        key={chave}
                        type="button"
                        onClick={() => setFiltro(chave)}
                        aria-pressed={filtro === chave}
                        className={[
                          'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                          filtro === chave
                            ? 'bg-brand-50 text-brand-700'
                            : 'text-muted hover:bg-board',
                        ].join(' ')}
                      >
                        {rotulo}
                      </button>
                    ))}
                  </div>
                </header>

                {visiveis.length === 0 ? (
                  <p className="px-4 py-8 text-center text-[12.5px] text-muted">
                    {consultas.length === 0
                      ? 'Nenhuma consulta para este tutor.'
                      : filtro === 'pagas'
                        ? 'Nenhuma consulta paga neste tutor.'
                        : 'Nenhuma consulta em aberto.'}
                  </p>
                ) : (
                  <ul className="max-h-[58vh] divide-y divide-hair-soft overflow-y-auto">
                    {visiveis.map((consulta) => {
                      const paga = pagos.has(consulta.id)
                      const ativa = selecionada?.id === consulta.id
                      return (
                        <li key={consulta.id}>
                          <button
                            type="button"
                            onClick={() => selecionarConsulta(consulta)}
                            aria-pressed={ativa}
                            className={[
                              'flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left transition-colors',
                              ativa ? 'bg-brand-50' : 'hover:bg-board/60',
                            ].join(' ')}
                          >
                            <span className="w-[86px] flex-none text-[12.5px] font-medium tabular">
                              {formatarData(consulta.dataHora)}
                            </span>
                            <span className="w-[54px] flex-none text-[12px] text-muted tabular">
                              {formatarHora(consulta.dataHora)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13px] font-medium">
                                {consulta.animalNome}
                              </span>
                              <span className="block truncate text-[11.5px] text-muted">
                                {consulta.veterinarioNome}
                              </span>
                            </span>
                            <Badge tom={situacaoDe(consulta, paga).tom}>
                              {situacaoDe(consulta, paga).nome}
                            </Badge>
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              <section className="rounded-xl border border-hair bg-white p-4">
                <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
                  <Wallet className="h-4 w-4 text-muted" aria-hidden="true" />
                  Pagamento
                </h2>

                {!selecionada ? (
                  <p className="mt-3 rounded-lg bg-board px-3 py-4 text-[12.5px] text-muted">
                    Selecione uma consulta à esquerda para ver o valor e o veterinário responsável.
                  </p>
                ) : (
                  <>
                    <div className="mt-3 rounded-lg border border-hair bg-board/60 px-3 py-2.5">
                      <p className="text-[12.5px] font-medium">
                        {selecionada.animalNome}, {formatarDataHora(selecionada.dataHora)}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-muted">
                        Veterinário responsável: {selecionada.veterinarioNome}
                      </p>
                    </div>

                    {pagamentoSelecionado ? (
                      <div className="mt-3 rounded-lg border-l-[3px] border-brand-500 bg-brand-50 px-3 py-3">
                        <p className="flex items-center gap-1.5 text-[13px] font-semibold text-brand-900">
                          <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
                          Consulta já paga
                        </p>
                        <p className="mt-1 text-[12.5px] text-brand-900">
                          {formatarMoeda(pagamentoSelecionado.valor)} ·{' '}
                          {pagamentoSelecionado.formaPagamentoDescricao} ·{' '}
                          {formatarData(pagamentoSelecionado.dataPagamento)}
                        </p>
                        <p className="mt-1 text-[11px] text-brand-900/70">
                          Registrado em {formatarDataHora(pagamentoSelecionado.criadoEm)}.
                        </p>
                      </div>
                    ) : (
                    <form onSubmit={registrarPagamento} className="mt-3 space-y-3" noValidate>
                      <div className="grid grid-cols-2 gap-3">
                        <Campo label="Valor (R$)" obrigatorio>
                          <Entrada
                            inputMode="decimal"
                            value={valor}
                            onChange={(e) => setValor(e.target.value)}
                            placeholder="180,00"
                            autoFocus
                          />
                        </Campo>
                        <Campo label="Data" obrigatorio>
                          <Entrada
                            type="date"
                            max={hojeIso()}
                            value={data}
                            onChange={(e) => setData(e.target.value)}
                          />
                        </Campo>
                      </div>

                      <Campo label="Forma de pagamento" obrigatorio>
                        <Selecao
                          value={forma}
                          onChange={(e) => setForma(e.target.value as FormaPagamento)}
                        >
                          {formas
                            .filter(([valorForma]) => metodosDisponiveis.includes(valorForma))
                            .map(([valorForma, rotulo]) => (
                              <option key={valorForma} value={valorForma}>
                                {rotulo}
                              </option>
                            ))}
                        </Selecao>
                      </Campo>

                      {forma === 'PIX' && (
                        <div className="rounded-lg border border-hair bg-board/60 px-3 py-2.5">
                          {pixDisponivel ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[11.5px] text-muted">
                                Mostre o QR Code para o cliente pagar.
                              </p>
                              <Botao
                                type="button"
                                variante="contorno"
                                tamanho="pequeno"
                                onClick={() => void abrirPix()}
                                carregando={carregandoPix}
                              >
                                <QrCode className="h-3.5 w-3.5" /> Mostrar QR Code Pix
                              </Botao>
                            </div>
                          ) : (
                            <p className="text-[11.5px] text-muted">
                              Este veterinário ainda não configurou uma chave Pix.
                            </p>
                          )}
                          {erroPix && (
                            <p role="alert" className="mt-2 text-[11.5px] text-alerta">
                              {erroPix}
                            </p>
                          )}
                        </div>
                      )}

                      <Campo label="Observações">
                        <Entrada
                          value={observacoes}
                          onChange={(e) => setObservacoes(e.target.value)}
                          placeholder="Opcional"
                          maxLength={300}
                        />
                      </Campo>

                      {erro && (
                        <div
                          role="alert"
                          className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
                        >
                          {erro}
                        </div>
                      )}

                      <Botao type="submit" className="w-full" carregando={salvando}>
                        Registrar pagamento
                      </Botao>
                    </form>
                    )}
                  </>
                )}

                {ultimo && (
                  <div className="mt-4 flex gap-2 rounded-lg border-l-[3px] border-brand-500 bg-brand-50 px-3 py-2.5 text-[12px] text-brand-900">
                    <CheckCircle2 className="h-4 w-4 flex-none text-brand-600" aria-hidden="true" />
                    <span>
                      {formatarMoeda(ultimo.valor)} registrados para {ultimo.consultaDescricao ??
                        ultimo.tutorNome}
                      . {ultimo.formaPagamentoDescricao}.
                    </span>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
      <Modal
        aberto={qrAberto}
        onFechar={() => setQrAberto(false)}
        titulo="Pagamento Pix"
        descricao={pix ? `${pix.veterinarioNome} · ${formatarMoeda(pix.valor)}` : undefined}
        largura="max-w-md"
      >
        {pix && (
          <div className="space-y-3 text-center">
            <div className="mx-auto w-fit rounded-xl border border-hair bg-white p-3">
              <QRCodeSVG value={pix.payload} size={220} marginSize={2} />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-ink">
                {formatarMoeda(pix.valor)} para {pix.nome}
              </p>
              <p className="text-[11px] text-muted">{pix.cidade}</p>
            </div>
            <pre className="max-h-24 overflow-auto rounded-lg border border-hair bg-board px-3 py-2 text-left text-[10px] leading-relaxed break-all whitespace-pre-wrap">
              {pix.payload}
            </pre>
            <Botao type="button" variante="contorno" onClick={() => void copiarPix()}>
              <Copy className="h-4 w-4" /> Copiar código Pix
            </Botao>
            <p className="text-[11px] text-muted">
              Após confirmar o recebimento, registre o pagamento como Pix no caixa.
            </p>
          </div>
        )}
      </Modal>
    </>
  )
}
