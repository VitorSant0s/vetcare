import { useCallback, useEffect, useState } from 'react'
import { Printer, Search, Syringe } from 'lucide-react'
import { useToast } from '../../components/Toast'
import { animaisApi, mensagemDeErro, vacinacoesApi } from '../../lib/api'
import { formatarData, hojeIso, statusProximaDose } from '../../lib/format'
import type { Animal, Vacinacao } from '../../types'
import { Badge, Botao, Campo, Carregando, Entrada, Modal } from '../../components/ui'

export function RecepcaoVacinas() {
  const { mostrar } = useToast()
  const [termo, setTermo] = useState('')
  const [animais, setAnimais] = useState<Animal[]>([])
  const [carregandoLista, setCarregandoLista] = useState(true)
  const [selecionado, setSelecionado] = useState<Animal | null>(null)
  const [vacinas, setVacinas] = useState<Vacinacao[]>([])
  const [carregandoVacinas, setCarregandoVacinas] = useState(false)
  const [modalAberto, setModalAberto] = useState(false)

  const buscarAnimais = useCallback(async (busca: string) => {
    try {
      const { data } = await animaisApi.listar(busca || undefined, 0, 50)
      setAnimais(data.content)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregandoLista(false)
    }
  }, [mostrar])

  useEffect(() => {
    const timer = window.setTimeout(() => buscarAnimais(termo), 300)
    return () => window.clearTimeout(timer)
  }, [termo, buscarAnimais])

  const carregarVacinas = useCallback(async (animalId: number) => {
    setCarregandoVacinas(true)
    try {
      const { data } = await vacinacoesApi.listar(animalId)
      setVacinas(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregandoVacinas(false)
    }
  }, [mostrar])

  function selecionar(animal: Animal) {
    setSelecionado(animal)
    setVacinas([])
    void carregarVacinas(animal.id)
  }

  const proxima = [...vacinas]
    .filter((v) => v.proximaDose)
    .sort((a, b) => (a.proximaDose! > b.proximaDose! ? 1 : -1))[0]

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-none font-bold tracking-[-0.03em]">
            Carteira de vacinação
          </h1>
          <p className="mt-1.5 text-[12.5px] text-muted">
            Selecione o animal para ver as doses e registrar uma nova vacina.
          </p>
        </div>
        {selecionado && (
          <div className="flex gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex h-9 items-center gap-2 rounded-lg border border-hair bg-white px-3 text-[12.5px] font-medium transition-colors hover:border-brand-300"
            >
              <Printer className="h-4 w-4" /> Imprimir carteira
            </button>
            <Botao onClick={() => setModalAberto(true)}>
              <Syringe className="h-4 w-4" /> Registrar vacina
            </Botao>
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <aside className="no-print overflow-hidden rounded-xl border border-hair bg-white">
          <div className="flex items-center gap-2 border-b border-hair px-3 py-2.5">
            <Search className="h-3.5 w-3.5 flex-none text-muted" aria-hidden="true" />
            <input
              value={termo}
              onChange={(e) => setTermo(e.target.value)}
              placeholder="Buscar animal ou tutor"
              aria-label="Buscar animal ou tutor"
              className="w-full border-0 bg-transparent text-[13px] outline-none placeholder:text-[#76817c]"
            />
          </div>

          {carregandoLista ? (
            <Carregando />
          ) : animais.length === 0 ? (
            <p className="px-4 py-6 text-center text-[12px] text-muted">Nenhum animal encontrado.</p>
          ) : (
            <ul className="max-h-[62vh] divide-y divide-hair-soft overflow-y-auto">
              {animais.map((animal) => {
                const ativo = selecionado?.id === animal.id
                return (
                  <li key={animal.id}>
                    <button
                      type="button"
                      onClick={() => selecionar(animal)}
                      aria-pressed={ativo}
                      className={[
                        'block w-full px-3.5 py-2.5 text-left transition-colors',
                        ativo ? 'bg-brand-50' : 'hover:bg-board/60',
                      ].join(' ')}
                    >
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-medium">{animal.nome}</span>
                        <span className="flex-none text-[10.5px] text-muted">{animal.especie}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-muted">
                        {animal.tutorNome}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </aside>

        <section className="overflow-hidden rounded-xl border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)]">
          {!selecionado ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                <Syringe className="h-4 w-4" />
              </div>
              <p className="text-[14px] font-medium">Escolha um animal</p>
              <p className="max-w-xs text-[12.5px] text-muted">
                A carteira mostra as doses aplicadas, o lote e a data da próxima dose.
              </p>
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-hair px-5 py-3.5">
                <div>
                  <h2 className="text-[20px] leading-tight font-bold tracking-[-0.025em]">
                    {selecionado.nome}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {[selecionado.especie, selecionado.raca].filter(Boolean).join(', ')} · Tutor(a):{' '}
                    {selecionado.tutorNome}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10.5px] text-muted">Próxima dose</p>
                  <p className="text-[13px] font-medium">
                    {statusProximaDose(proxima?.proximaDose).texto}
                  </p>
                </div>
              </header>

              {carregandoVacinas ? (
                <Carregando />
              ) : vacinas.length === 0 ? (
                <div className="px-5 py-10 text-center">
                  <p className="text-[13.5px] font-medium">Nenhuma vacina registrada</p>
                  <p className="mt-1 text-[12.5px] text-muted">
                    Registre a primeira dose para começar a carteira.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-hair-soft">
                  {vacinas.map((vacina) => {
                    const dose = statusProximaDose(vacina.proximaDose)
                    return (
                      <li key={vacina.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13.5px] font-semibold">{vacina.tipoVacina}</p>
                          {vacina.lote && (
                            <span className="text-[11px] text-muted">lote {vacina.lote}</span>
                          )}
                          <Badge
                            tom={
                              dose.tom === 'vermelho'
                                ? 'vermelho'
                                : dose.tom === 'ambar'
                                  ? 'ambar'
                                  : dose.tom === 'verde'
                                    ? 'verde'
                                    : 'neutro'
                            }
                          >
                            {dose.texto}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[11.5px] text-muted">
                          Aplicada em {formatarData(vacina.dataAplicacao)}
                          {vacina.proximaDose && ` · próxima em ${formatarData(vacina.proximaDose)}`}
                          {vacina.veterinarioNome && ` · ${vacina.veterinarioNome}`}
                        </p>
                        {vacina.observacoes && (
                          <p className="mt-1 text-[11.5px] text-ink/70">{vacina.observacoes}</p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </section>
      </div>

      {selecionado && (
        <Modal
          aberto={modalAberto}
          onFechar={() => setModalAberto(false)}
          titulo="Registrar vacina"
          descricao={`${selecionado.nome} · ${selecionado.tutorNome}`}
        >
          <FormularioVacina
            animalId={selecionado.id}
            onCancelar={() => setModalAberto(false)}
            onSalvo={async () => {
              setModalAberto(false)
              await carregarVacinas(selecionado.id)
            }}
            onErro={(mensagem) => mostrar(mensagem, 'erro')}
          />
        </Modal>
      )}
    </>
  )
}

function FormularioVacina({
  animalId,
  onCancelar,
  onSalvo,
  onErro,
}: {
  animalId: number
  onCancelar: () => void
  onSalvo: () => void
  onErro: (mensagem: string) => void
}) {
  const [tipoVacina, setTipoVacina] = useState('')
  const [lote, setLote] = useState('')
  const [dataAplicacao, setDataAplicacao] = useState(hojeIso())
  const [proximaDose, setProximaDose] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    if (tipoVacina.trim().length < 2) {
      setErro('Informe o tipo da vacina.')
      return
    }
    if (!dataAplicacao) {
      setErro('Informe a data de aplicação.')
      return
    }
    setSalvando(true)
    try {
      await vacinacoesApi.criar(animalId, {
        tipoVacina: tipoVacina.trim(),
        lote: lote.trim() || null,
        dataAplicacao,
        proximaDose: proximaDose || null,
        observacoes: observacoes.trim() || null,
      })
      onSalvo()
    } catch (error) {
      const mensagem = mensagemDeErro(error)
      setErro(mensagem)
      onErro(mensagem)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form onSubmit={salvar} className="space-y-3.5" noValidate>
      <Campo label="Vacina" obrigatorio>
        <Entrada
          value={tipoVacina}
          onChange={(e) => setTipoVacina(e.target.value)}
          placeholder="Ex.: V10, antirrábica, V8"
          maxLength={60}
          autoFocus
        />
      </Campo>

      <div className="grid gap-3.5 sm:grid-cols-2">
        <Campo label="Data de aplicação" obrigatorio>
          <Entrada
            type="date"
            value={dataAplicacao}
            onChange={(e) => setDataAplicacao(e.target.value)}
          />
        </Campo>
        <Campo label="Próxima dose">
          <Entrada
            type="date"
            value={proximaDose}
            onChange={(e) => setProximaDose(e.target.value)}
          />
        </Campo>
      </div>

      <Campo label="Lote">
        <Entrada value={lote} onChange={(e) => setLote(e.target.value)} placeholder="Opcional" />
      </Campo>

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

      <div className="flex justify-end gap-2 pt-1">
        <Botao type="button" variante="contorno" onClick={onCancelar}>
          Cancelar
        </Botao>
        <Botao type="submit" carregando={salvando}>
          Salvar vacina
        </Botao>
      </div>
    </form>
  )
}
