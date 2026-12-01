import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  CalendarPlus,
  ClipboardList,
  Download,
  RefreshCw,
  FileText,
  KeyRound,
  PawPrint,
  Pencil,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useClienteAuth } from '../../context/ClienteAuthContext'
import { useToast } from '../../components/Toast'
import { clienteApi, limparTokenCliente, mensagemDeErro } from '../../lib/api'
import {
  daquiADiasIso,
  formatarCpf,
  formatarDataHora,
  idade,
  paraInputDateTime,
} from '../../lib/format'
import type {
  Animal,
  HorarioDisponivel,
  SolicitacaoAgendamento,
  VeterinarioPublico,
} from '../../types'
import {
  Badge,
  Botao,
  Campo,
  Carregando,
  Cartao,
  Entrada,
  Modal,
  Selecao,
  Vazio,
} from '../../components/ui'

const petSchema = z.object({
  nome: z.string().min(2, 'Informe o nome do pet'),
  especie: z.string().min(1, 'Selecione a espécie'),
  raca: z.string().optional(),
  sexo: z.string().optional(),
  dataNascimento: z.string().optional(),
})

type PetForm = z.infer<typeof petSchema>

const petVazio: PetForm = { nome: '', especie: 'Cão', raca: '', sexo: '', dataNascimento: '' }

const senhaSchema = z
  .object({
    atual: z.string().min(1, 'Informe a senha atual'),
    nova: z.string().min(6, 'A nova senha deve ter ao menos 6 caracteres'),
    confirmacao: z.string().min(1, 'Confirme a nova senha'),
  })
  .refine((dados) => dados.nova === dados.confirmacao, {
    path: ['confirmacao'],
    message: 'As senhas não coincidem',
  })

type SenhaForm = z.infer<typeof senhaSchema>

export function PortalCliente() {
  const { tutor, alterarSenha, marcarSenhaAlterada, atualizarTutor } = useClienteAuth()
  const primeiroAcesso = tutor?.primeiroAcesso ?? false
  const { mostrar } = useToast()
  const [params, setParams] = useSearchParams()
  const aba = params.get('aba') ?? 'inicio'

  const [pets, setPets] = useState<Animal[]>([])
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoAgendamento[]>([])
  const [carregando, setCarregando] = useState(true)
  const [modalPet, setModalPet] = useState(false)
  const [petEditando, setPetEditando] = useState<Animal | null>(null)
  const [salvandoPet, setSalvandoPet] = useState(false)
  const [erroPet, setErroPet] = useState('')
  const [modalSenha, setModalSenha] = useState(false)
  const [salvandoSenha, setSalvandoSenha] = useState(false)
  const [erroSenha, setErroSenha] = useState('')
  const [consentimentoAceito, setConsentimentoAceito] = useState(false)
  const [salvandoConsentimento, setSalvandoConsentimento] = useState(false)
  const [erroConsentimento, setErroConsentimento] = useState('')
  const [modalExclusao, setModalExclusao] = useState(false)
  const [excluindoConta, setExcluindoConta] = useState(false)
  const [exportando, setExportando] = useState(false)

  const [petSelecionado, setPetSelecionado] = useState('')
  const [diaSelecionado, setDiaSelecionado] = useState(() => daquiADiasIso(1))
  const [horaSelecionada, setHoraSelecionada] = useState<string | null>(null)
  const [horarios, setHorarios] = useState<HorarioDisponivel[]>([])
  const [carregandoHorarios, setCarregandoHorarios] = useState(false)
  const [veterinarios, setVeterinarios] = useState<VeterinarioPublico[]>([])
  const [veterinarioSelecionado, setVeterinarioSelecionado] = useState('')
  const [carregandoVeterinarios, setCarregandoVeterinarios] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [erroPedido, setErroPedido] = useState('')
  const [enviandoPedido, setEnviandoPedido] = useState(false)

  const petForm = useForm<PetForm>({ resolver: zodResolver(petSchema), defaultValues: petVazio })
  const senhaForm = useForm<SenhaForm>({ resolver: zodResolver(senhaSchema) })

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const [petsResp, pedidosResp] = await Promise.all([
        clienteApi.listarPets(),
        clienteApi.listarSolicitacoes(),
      ])
      setPets(petsResp.data)
      setSolicitacoes(pedidosResp.data)
      if (!petSelecionado && petsResp.data.length > 0) setPetSelecionado(String(petsResp.data[0].id))
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [mostrar, petSelecionado])

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (primeiroAcesso) setModalSenha(true)
  }, [primeiroAcesso])

  const proxima = useMemo(
    () =>
      [...solicitacoes]
        .filter((s) => s.status === 'APROVADA')
        .sort((a, b) => (a.dataPreferida > b.dataPreferida ? 1 : -1))[0],
    [solicitacoes],
  )

  const dias = useMemo(
    () =>
      Array.from({ length: 14 }, (_, indice) => {
        const valor = daquiADiasIso(indice)
        const data = new Date(`${valor}T12:00:00`)
        return {
          valor,
          dia: String(data.getDate()).padStart(2, '0'),
          semana: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })
            .format(data)
            .replace('.', ''),
          hoje: indice === 0,
        }
      }),
    [],
  )

  const carregarHorarios = useCallback(async (dia: string, veterinarioId: number) => {
    setCarregandoHorarios(true)
    try {
      const { data } = await clienteApi.horarios(dia, veterinarioId)
      setHorarios(data)
    } catch {
      setHorarios([])
    } finally {
      setCarregandoHorarios(false)
    }
  }, [])

  useEffect(() => {
    if (aba !== 'agendar' || veterinarios.length > 0) return
    setCarregandoVeterinarios(true)
    clienteApi
      .veterinarios()
      .then(({ data }) => {
        setVeterinarios(data)
        if (data[0]) setVeterinarioSelecionado((atual) => atual || String(data[0].id))
      })
      .catch(() => setVeterinarios([]))
      .finally(() => setCarregandoVeterinarios(false))
  }, [aba, veterinarios.length])

  useEffect(() => {
    if (aba !== 'agendar' || !veterinarioSelecionado) return
    void carregarHorarios(diaSelecionado, Number(veterinarioSelecionado))
  }, [aba, diaSelecionado, veterinarioSelecionado, carregarHorarios])

  function escolherVeterinario(id: string) {
    setVeterinarioSelecionado(id)
    setHoraSelecionada(null)
  }

  function escolherDia(dia: string) {
    setDiaSelecionado(dia)
    setHoraSelecionada(null)
  }

  function irPara(novaAba: string) {
    setParams({ aba: novaAba })
  }

  function abrirNovoPet() {
    setPetEditando(null)
    setErroPet('')
    petForm.reset(petVazio)
    setModalPet(true)
  }

  function abrirEdicaoPet(pet: Animal) {
    setPetEditando(pet)
    setErroPet('')
    petForm.reset({
      nome: pet.nome,
      especie: pet.especie,
      raca: pet.raca ?? '',
      sexo: pet.sexo ?? '',
      dataNascimento: pet.dataNascimento ?? '',
    })
    setModalPet(true)
  }

  async function salvarPet(dados: PetForm) {
    setSalvandoPet(true)
    setErroPet('')
    const payload = {
      nome: dados.nome.trim(),
      especie: dados.especie,
      raca: dados.raca?.trim() || null,
      sexo: dados.sexo || null,
      dataNascimento: dados.dataNascimento || null,
    }
    try {
      if (petEditando) {
        await clienteApi.atualizarPet(petEditando.id, payload)
        mostrar('Dados do pet atualizados.')
      } else {
        await clienteApi.criarPet(payload)
        mostrar('Pet cadastrado com sucesso.')
      }
      setModalPet(false)
      await carregar()
    } catch (error) {
      setErroPet(mensagemDeErro(error))
    } finally {
      setSalvandoPet(false)
    }
  }

  async function registrarConsentimento() {
    if (!consentimentoAceito) {
      setErroConsentimento('Marque a caixa para continuar.')
      return
    }
    setSalvandoConsentimento(true)
    setErroConsentimento('')
    try {
      const { data } = await clienteApi.consentir('1.0')
      atualizarTutor(data)
      mostrar('Consentimento registrado. Obrigado!')
    } catch (error) {
      setErroConsentimento(mensagemDeErro(error))
    } finally {
      setSalvandoConsentimento(false)
    }
  }

  async function exportarMeusDados() {
    setExportando(true)
    try {
      const { data } = await clienteApi.meusDados()
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'meus-dados-vetcare.json'
      link.click()
      URL.revokeObjectURL(url)
      mostrar('Seus dados foram exportados.')
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setExportando(false)
    }
  }

  async function excluirMinhaConta() {
    setExcluindoConta(true)
    try {
      await clienteApi.excluirConta()
      limparTokenCliente()
      window.location.assign('/cliente/login')
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
      setExcluindoConta(false)
    }
  }

  async function salvarSenha(dados: SenhaForm) {
    setSalvandoSenha(true)
    setErroSenha('')
    try {
      await alterarSenha(dados.atual, dados.nova)
      marcarSenhaAlterada()
      mostrar('Senha alterada com sucesso.')
      setModalSenha(false)
      senhaForm.reset()
    } catch (error) {
      setErroSenha(mensagemDeErro(error))
    } finally {
      setSalvandoSenha(false)
    }
  }

  async function pedirAgendamento() {
    setErroPedido('')
    if (!petSelecionado) {
      setErroPedido('Selecione o pet.')
      return
    }
    if (!veterinarioSelecionado) {
      setErroPedido('Escolha o veterinário.')
      return
    }
    if (!horaSelecionada) {
      setErroPedido('Escolha um horário livre.')
      return
    }
    setEnviandoPedido(true)
    try {
      await clienteApi.solicitar({
        animalId: Number(petSelecionado),
        veterinarioId: Number(veterinarioSelecionado),
        dataPreferida: `${diaSelecionado}T${horaSelecionada}:00`,
        motivo: motivo.trim() || null,
      })
      mostrar('Pedido enviado. A recepção confirmará o horário.')
      setMotivo('')
      setHoraSelecionada(null)
      await carregar()
      irPara('pedidos')
    } catch (error) {
      setErroPedido(mensagemDeErro(error))
      // o horário pode ter sido ocupado enquanto o cliente escolhia
      if (veterinarioSelecionado) {
        await carregarHorarios(diaSelecionado, Number(veterinarioSelecionado))
      }
      setHoraSelecionada(null)
    } finally {
      setEnviandoPedido(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium tracking-widest text-brand-600 uppercase">
          Portal do cliente
        </p>
        <h1 className="text-2xl font-semibold text-slate-900">Olá, {tutor?.nome.split(' ')[0]}!</h1>
        <p className="text-sm text-slate-500">Cuide dos seus pets e acompanhe seus pedidos.</p>
      </div>

      {aba === 'inicio' && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Cartao className="p-4 lg:col-span-2">
              <h2 className="text-sm font-semibold text-slate-800">Seus pets</h2>
              {carregando ? (
                <Carregando />
              ) : pets.length === 0 ? (
                <Vazio
                  titulo="Nenhum pet cadastrado"
                  descricao="Cadastre seu primeiro pet para solicitar atendimento."
                  acao={<Botao onClick={abrirNovoPet}>Cadastrar pet</Botao>}
                />
              ) : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {pets.map((pet) => (
                    <div key={pet.id} className="rounded-xl border border-slate-200 p-3">
                      <p className="font-medium text-slate-800">{pet.nome}</p>
                      <p className="text-xs text-slate-500">
                        {pet.especie} · {pet.raca || 'Raça não informada'} · {idade(pet.dataNascimento)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Cartao>

            <Cartao className="p-4">
              <h2 className="text-sm font-semibold text-slate-800">Ações rápidas</h2>
              <div className="mt-3 space-y-2">
                <Botao className="w-full" onClick={() => irPara('agendar')}>
                  <CalendarPlus className="h-4 w-4" /> Pedir agendamento
                </Botao>
                <Botao variante="contorno" className="w-full" onClick={() => irPara('pets')}>
                  <PawPrint className="h-4 w-4" /> Gerenciar pets
                </Botao>
                <Botao variante="contorno" className="w-full" onClick={() => irPara('pedidos')}>
                  <ClipboardList className="h-4 w-4" /> Ver pedidos
                </Botao>
                <Botao variante="contorno" className="w-full" onClick={() => irPara('conta')}>
                  <Settings className="h-4 w-4" /> Minha conta
                </Botao>
              </div>
              {proxima && (
                <div className="mt-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-800">
                  <p className="font-medium">Próximo atendimento</p>
                  <p className="mt-1 text-xs">
                    {proxima.animalNome} · {formatarDataHora(proxima.dataPreferida)}
                  </p>
                </div>
              )}
            </Cartao>
          </div>

        </>
      )}

      {aba === 'pets' && (
        <>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Meus pets</h2>
            <Botao onClick={abrirNovoPet}>
              <Plus className="h-4 w-4" /> Novo pet
            </Botao>
          </div>
          {pets.length === 0 ? (
            <Cartao>
              <Vazio
                titulo="Nenhum pet cadastrado"
                descricao="Cadastre seu pet para solicitar consultas."
                acao={<Botao onClick={abrirNovoPet}>Cadastrar pet</Botao>}
              />
            </Cartao>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pets.map((pet) => (
                <Cartao key={pet.id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <PawPrint className="h-5 w-5" />
                    </div>
                    <button
                      onClick={() => abrirEdicaoPet(pet)}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                      aria-label={`Editar ${pet.nome}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-3 font-semibold text-slate-900">{pet.nome}</p>
                  <p className="text-sm text-slate-500">
                    {pet.especie} · {pet.raca || 'Raça não informada'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{idade(pet.dataNascimento)}</p>
                  <Link
                    to={`/portal/cliente/pets/${pet.id}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-700 underline underline-offset-2"
                  >
                    <FileText className="h-3.5 w-3.5" /> Ver prontuário
                  </Link>
                </Cartao>
              ))}
            </div>
          )}
        </>
      )}

      {aba === 'agendar' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Cartao className="p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <CalendarPlus className="h-5 w-5 text-brand-600" /> Pedir agendamento
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Escolha o veterinário e um horário livre. A recepção confirma.
            </p>

            <div className="mt-4 space-y-4">
              <Campo label="Pet" obrigatorio>
                <Selecao value={petSelecionado} onChange={(e) => setPetSelecionado(e.target.value)}>
                  <option value="">Selecione o pet</option>
                  {pets.map((pet) => (
                    <option key={pet.id} value={pet.id}>
                      {pet.nome} · {pet.especie}
                    </option>
                  ))}
                </Selecao>
              </Campo>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-muted">Veterinário</p>
                {carregandoVeterinarios ? (
                  <p className="py-2 text-[12px] text-muted">Carregando veterinários…</p>
                ) : veterinarios.length === 0 ? (
                  <p className="py-2 text-[12px] text-muted">
                    Nenhum veterinário disponível no momento.
                  </p>
                ) : (
                  <div className="flex gap-2 overflow-x-auto pb-1.5">
                    {veterinarios.map((veterinario) => {
                      const ativo = veterinarioSelecionado === String(veterinario.id)
                      return (
                        <button
                          key={veterinario.id}
                          type="button"
                          onClick={() => escolherVeterinario(String(veterinario.id))}
                          aria-pressed={ativo}
                          className={[
                            'min-w-[180px] flex-1 rounded-lg border px-3 py-2 text-left transition-colors',
                            ativo
                              ? 'border-brand-600 bg-brand-50'
                              : 'border-hair bg-white hover:border-brand-300',
                          ].join(' ')}
                        >
                          <span className="block truncate text-[12.5px] font-medium text-slate-800">
                            {veterinario.nome}
                          </span>
                          <span className="mt-0.5 block truncate text-[10.5px] text-muted">
                            {veterinario.especialidade || 'Clínica geral'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-muted">Dia</p>
                <div className="flex gap-2 overflow-x-auto pb-1.5">
                  {dias.map((dia) => {
                    const ativo = diaSelecionado === dia.valor
                    return (
                      <button
                        key={dia.valor}
                        type="button"
                        onClick={() => escolherDia(dia.valor)}
                        aria-pressed={ativo}
                        className={[
                          'flex w-[54px] flex-none flex-col items-center rounded-lg border px-1 py-2 transition-colors',
                          ativo
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-hair bg-white text-slate-700 hover:border-brand-300',
                        ].join(' ')}
                      >
                        <span
                          className={[
                            'text-[10px] leading-none',
                            ativo ? 'text-brand-100' : 'text-muted',
                          ].join(' ')}
                        >
                          {dia.hoje ? 'hoje' : dia.semana}
                        </span>
                        <span className="mt-1 text-[16px] leading-none font-semibold tabular">
                          {dia.dia}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-[12px] font-medium text-muted">Horário</p>
                  <button
                    type="button"
                    onClick={() =>
                      veterinarioSelecionado &&
                      void carregarHorarios(diaSelecionado, Number(veterinarioSelecionado))
                    }
                    className="flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-ink"
                  >
                    <RefreshCw className="h-3 w-3" /> Atualizar
                  </button>
                </div>

                {carregandoHorarios ? (
                  <p className="py-4 text-[12px] text-muted">Carregando horários…</p>
                ) : horarios.length === 0 ? (
                  <p className="py-4 text-[12px] text-muted">
                    Nenhum horário cadastrado para este dia.
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {horarios.map((horario) => {
                      const ativo = horaSelecionada === horario.hora
                      return (
                        <button
                          key={horario.hora}
                          type="button"
                          disabled={!horario.disponivel}
                          onClick={() => setHoraSelecionada(horario.hora)}
                          aria-pressed={ativo}
                          aria-label={
                            horario.disponivel
                              ? `Horário ${horario.hora}, livre`
                              : `Horário ${horario.hora}, ocupado`
                          }
                          className={[
                            'h-9 rounded-lg border text-[12.5px] font-medium tabular transition-colors',
                            ativo
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : horario.disponivel
                                ? 'border-hair bg-white text-slate-700 hover:border-brand-400'
                                : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through',
                          ].join(' ')}
                        >
                          {horario.hora}
                        </button>
                      )
                    })}
                  </div>
                )}

                {!carregandoHorarios &&
                  horarios.length > 0 &&
                  horarios.every((horario) => !horario.disponivel) && (
                    <p className="mt-2 text-[12px] text-amber-700">
                      Sem horários livres neste dia. Tente outra data.
                    </p>
                  )}
              </div>

              <Campo label="Motivo / observação">
                <Entrada
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: coceira, vacina, retorno"
                  maxLength={500}
                />
              </Campo>

              {erroPedido && (
                <div
                  role="alert"
                  className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
                >
                  {erroPedido}
                </div>
              )}

              <Botao
                className="w-full"
                onClick={pedirAgendamento}
                carregando={enviandoPedido}
                disabled={pets.length === 0 || !horaSelecionada}
              >
                Pedir horário
              </Botao>
              {pets.length === 0 && (
                <p className="text-center text-xs text-amber-600">
                  Cadastre um pet antes de solicitar atendimento.
                </p>
              )}
            </div>
          </Cartao>

          <Cartao className="p-5">
            <h2 className="text-sm font-semibold text-slate-800">Como funciona</h2>
            <ol className="mt-3 space-y-3 text-sm text-slate-600">
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                  1
                </span>
                Você escolhe um horário livre na agenda e envia o pedido.
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                  2
                </span>
                A recepção confirma o horário e avisa por e-mail.
              </li>
              <li className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700">
                  3
                </span>
                O status do pedido aparece em “Meus pedidos”.
              </li>
            </ol>

            <div className="mt-5 border-t border-hair-soft pt-4">
              <p className="text-[11px] text-muted">Legenda dos horários</p>
              <ul className="mt-2 space-y-2 text-[12px] text-slate-600">
                <li className="flex items-center gap-2">
                  <span className="h-5 w-8 rounded border border-hair bg-white" aria-hidden="true" />
                  Livre
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className="h-5 w-8 rounded border border-slate-200 bg-slate-100"
                    aria-hidden="true"
                  />
                  Ocupado
                </li>
                <li className="flex items-center gap-2">
                  <span className="h-5 w-8 rounded bg-brand-600" aria-hidden="true" />
                  Selecionado
                </li>
              </ul>
            </div>
          </Cartao>
        </div>
      )}

      {aba === 'pedidos' && (
        <Cartao>
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-800">Meus pedidos de agendamento</h2>
          </div>
          {carregando ? (
            <Carregando />
          ) : solicitacoes.length === 0 ? (
            <Vazio
              titulo="Nenhum pedido"
              descricao="Você ainda não solicitou agendamento."
              acao={<Botao onClick={() => irPara('agendar')}>Pedir agendamento</Botao>}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {solicitacoes.map((solicitacao) => (
                <li key={solicitacao.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-800">
                      {solicitacao.animalNome} · {formatarDataHora(solicitacao.dataPreferida)}
                      {solicitacao.veterinarioNome && ` · ${solicitacao.veterinarioNome}`}
                    </p>
                    {solicitacao.motivo && <p className="text-xs text-slate-500">{solicitacao.motivo}</p>}
                    {solicitacao.observacaoResposta && (
                      <p className="mt-1 text-xs text-slate-500">
                        Resposta da clínica: {solicitacao.observacaoResposta}
                      </p>
                    )}
                  </div>
                  <Badge
                    tom={
                      solicitacao.status === 'APROVADA'
                        ? 'verde'
                        : solicitacao.status === 'RECUSADA'
                          ? 'vermelho'
                          : 'ambar'
                    }
                  >
                    {solicitacao.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}

      <Modal
        aberto={!!tutor && !tutor.consentimentoEm}
        onFechar={() => undefined}
        titulo="Consentimento LGPD"
        descricao="Para usar o portal, precisamos do seu consentimento para tratar os dados pessoais e clínicos."
        largura="max-w-lg"
      >
        <div className="space-y-4 text-sm text-slate-600">
          <p>
            Usamos seus dados para atendimento veterinário, prontuário, agenda, vacinação, avisos e
            obrigações legais. Você pode acessar, corrigir, exportar ou solicitar a exclusão dos seus
            dados.
          </p>
          <p>
            Leia a{' '}
            <a href="/privacidade" target="_blank" rel="noreferrer" className="font-medium text-brand-700 hover:underline">
              Política de Privacidade e LGPD
            </a>
            .
          </p>
          <label className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2.5">
            <input
              type="checkbox"
              checked={consentimentoAceito}
              onChange={(e) => setConsentimentoAceito(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300"
            />
            <span>
              Li e concordo com o tratamento dos meus dados pessoais e dos dados clínicos dos meus pets.
            </span>
          </label>
          {erroConsentimento && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">
              {erroConsentimento}
            </div>
          )}
          <Botao className="w-full" onClick={registrarConsentimento} carregando={salvandoConsentimento}>
            Aceitar e continuar
          </Botao>
        </div>
      </Modal>

      <Modal
        aberto={modalExclusao}
        onFechar={() => setModalExclusao(false)}
        titulo="Excluir minha conta"
        descricao="Esta ação anonimiza seus dados pessoais e encerra o acesso ao portal."
        largura="max-w-md"
      >
        <div className="space-y-4 text-sm text-slate-600">
          <p>
            Seus dados de identificação e contato serão anonimizados. Registros clínicos e financeiros
            podem ser preservados pelo prazo legal aplicável à clínica.
          </p>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            A exclusão não poderá ser desfeita. Se quiser uma cópia, baixe seus dados antes.
          </p>
          <div className="flex justify-end gap-2">
            <Botao variante="contorno" onClick={() => setModalExclusao(false)}>
              Cancelar
            </Botao>
            <Botao variante="perigo" onClick={excluirMinhaConta} carregando={excluindoConta}>
              Excluir definitivamente
            </Botao>
          </div>
        </div>
      </Modal>

      {aba === 'conta' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Cartao className="p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <UserRound className="h-5 w-5 text-brand-600" /> Dados da conta
            </h2>
            <p className="mt-1 text-sm text-slate-500">Informações do seu cadastro na clínica.</p>
            <dl className="mt-4 grid gap-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Nome</dt>
                <dd className="font-medium text-slate-800">{tutor?.nome}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">CPF</dt>
                <dd className="text-slate-700">{tutor?.cpf ? formatarCpf(tutor.cpf) : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">E-mail</dt>
                <dd className="text-slate-700">{tutor?.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Telefone</dt>
                <dd className="text-slate-700">{tutor?.telefone || '—'}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-slate-500">
              Para corrigir seus dados cadastrais, fale com a recepção da clínica.
            </p>
          </Cartao>

          <Cartao className="p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <KeyRound className="h-5 w-5 text-brand-600" /> Segurança
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Troque sua senha periodicamente. O logout encerra as sessões ativas.
            </p>
            <Botao className="mt-4" onClick={() => setModalSenha(true)}>
              <KeyRound className="h-4 w-4" /> Alterar senha
            </Botao>
            <p className="mt-3 text-xs text-slate-500">
              Ao alterar a senha, os tokens anteriores são revogados e você entra novamente.
            </p>
          </Cartao>

          <Cartao className="p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-brand-600" /> Privacidade e LGPD
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Consulte a política, baixe uma cópia dos seus dados ou solicite a exclusão da conta.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href="/privacidade"
                target="_blank"
                rel="noreferrer"
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Política de privacidade
              </a>
              <Botao variante="contorno" onClick={exportarMeusDados} carregando={exportando}>
                <Download className="h-3.5 w-3.5" /> Baixar meus dados
              </Botao>
              <Botao variante="perigo" onClick={() => setModalExclusao(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Excluir conta
              </Botao>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Consentimento LGPD:{' '}
              {tutor?.consentimentoEm
                ? `registrado na versão ${tutor.consentimentoVersao ?? '1.0'}`
                : 'pendente'}
              .
            </p>
          </Cartao>
        </div>
      )}

      <Modal
        aberto={modalPet}
        onFechar={() => setModalPet(false)}
        titulo={petEditando ? 'Editar pet' : 'Novo pet'}
        descricao="Os dados ficam vinculados ao seu cadastro."
      >
        <form onSubmit={petForm.handleSubmit(salvarPet)} className="space-y-4" noValidate>
          <Campo label="Nome" erro={petForm.formState.errors.nome?.message} obrigatorio>
            <Entrada placeholder="Thor" {...petForm.register('nome')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Espécie" erro={petForm.formState.errors.especie?.message} obrigatorio>
              <Selecao {...petForm.register('especie')}>
                {['Cão', 'Gato', 'Ave', 'Coelho', 'Réptil', 'Outro'].map((especie) => (
                  <option key={especie} value={especie}>
                    {especie}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo label="Raça" erro={petForm.formState.errors.raca?.message}>
              <Entrada placeholder="Golden Retriever" {...petForm.register('raca')} />
            </Campo>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Sexo">
              <Selecao {...petForm.register('sexo')}>
                <option value="">Não informado</option>
                <option value="Macho">Macho</option>
                <option value="Fêmea">Fêmea</option>
              </Selecao>
            </Campo>
            <Campo label="Data de nascimento">
              <Entrada type="date" max={paraInputDateTime(new Date()).slice(0, 10)} {...petForm.register('dataNascimento')} />
            </Campo>
          </div>
          {erroPet && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erroPet}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Botao type="button" variante="contorno" onClick={() => setModalPet(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={salvandoPet}>
              Salvar pet
            </Botao>
          </div>
        </form>
      </Modal>

      <Modal
        aberto={modalSenha}
        onFechar={() => {
          if (!primeiroAcesso) setModalSenha(false)
        }}
        titulo={primeiroAcesso ? 'Defina sua nova senha' : 'Alterar senha'}
        descricao={
          primeiroAcesso
            ? 'No primeiro acesso, troque a senha temporária fornecida pela clínica.'
            : 'Informe a senha atual e a nova senha.'
        }
        largura="max-w-md"
      >
        <form onSubmit={senhaForm.handleSubmit(salvarSenha)} className="space-y-4" noValidate>
          <Campo label="Senha atual" erro={senhaForm.formState.errors.atual?.message} obrigatorio>
            <Entrada type="password" autoComplete="current-password" {...senhaForm.register('atual')} />
          </Campo>
          <Campo label="Nova senha" erro={senhaForm.formState.errors.nova?.message} obrigatorio>
            <Entrada type="password" autoComplete="new-password" {...senhaForm.register('nova')} />
          </Campo>
          <Campo label="Confirmar nova senha" erro={senhaForm.formState.errors.confirmacao?.message} obrigatorio>
            <Entrada type="password" autoComplete="new-password" {...senhaForm.register('confirmacao')} />
          </Campo>
          {erroSenha && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erroSenha}
            </div>
          )}
          <div className="flex justify-end gap-2">
            {!primeiroAcesso && (
              <Botao type="button" variante="contorno" onClick={() => setModalSenha(false)}>
                Cancelar
              </Botao>
            )}
            <Botao type="submit" carregando={salvandoSenha}>
              Salvar nova senha
            </Botao>
          </div>
        </form>
      </Modal>

    </div>
  )
}
