import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { PawPrint, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../components/Toast'
import {
  formatarCpf,
  formatarData,
  formatarTelefone,
  hojeIso,
  normalizarBusca,
} from '../lib/format'
import { animaisApi, camposDeErro, mensagemDeErro, tutoresApi } from '../lib/api'
import type { Animal, PageResponse, Tutor } from '../types'
import {
  AreaTexto,
  Badge,
  Botao,
  Busca,
  CabecalhoPagina,
  Campo,
  Carregando,
  Cartao,
  Confirmacao,
  Entrada,
  Modal,
  Paginacao,
  Selecao,
  Vazio,
} from '../components/ui'

const especies = ['Cão', 'Gato', 'Ave', 'Coelho', 'Réptil', 'Outro']

type AnimalForm = {
  nome: string
  especie: string
  raca: string
  sexo: string
  dataNascimento: string
}

const animalVazio: AnimalForm = {
  nome: '',
  especie: 'Cão',
  raca: '',
  sexo: '',
  dataNascimento: '',
}

const schema = z.object({
  nome: z.string().min(3, 'Informe o nome completo'),
  cpf: z.string().min(11, 'CPF inválido'),
  email: z.string().min(1, 'Informe o e-mail').email('E-mail inválido'),
  telefone: z.string().min(10, 'Telefone inválido'),
  endereco: z.string().optional(),
  senha: z
    .string()
    .optional()
    .refine((valor) => !valor || valor.length >= 6, {
      message: 'A senha deve ter ao menos 6 caracteres',
    }),
  ativo: z.boolean(),
})

type Formulario = z.infer<typeof schema>

const vazio: Formulario = {
  nome: '',
  cpf: '',
  email: '',
  telefone: '',
  endereco: '',
  senha: '',
  ativo: true,
}

export function Tutores() {
  const { usuario } = useAuth()
  const { pathname } = useLocation()
  const baseProntuario = pathname.startsWith('/recepcao') ? '/recepcao' : ''
  const { mostrar } = useToast()
  const podeEditar = usuario?.perfil !== 'VETERINARIO'

  const [dados, setDados] = useState<PageResponse<Tutor> | null>(null)
  const [termo, setTermo] = useState('')
  const [pagina, setPagina] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [modalAberto, setModalAberto] = useState(false)
  const [editando, setEditando] = useState<Tutor | null>(null)
  const [excluindo, setExcluindo] = useState<Tutor | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erroApi, setErroApi] = useState('')
  const [detalhe, setDetalhe] = useState<Tutor | null>(null)
  const [animais, setAnimais] = useState<Animal[]>([])
  const [carregandoAnimais, setCarregandoAnimais] = useState(false)
  const [animalAberto, setAnimalAberto] = useState(false)
  const [animalEditando, setAnimalEditando] = useState<Animal | null>(null)
  const [animalExcluindo, setAnimalExcluindo] = useState<Animal | null>(null)
  const [animalForm, setAnimalForm] = useState<AnimalForm>(animalVazio)
  const [erroAnimal, setErroAnimal] = useState('')
  const [salvandoAnimal, setSalvandoAnimal] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Formulario>({ resolver: zodResolver(schema), defaultValues: vazio })

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const { data } = await tutoresApi.listar(normalizarBusca(termo) || undefined, pagina, 10)
      setDados(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [termo, pagina, mostrar])

  useEffect(() => {
    const timer = window.setTimeout(carregar, 250)
    return () => window.clearTimeout(timer)
  }, [carregar])

  function abrirNovo() {
    setEditando(null)
    setErroApi('')
    reset(vazio)
    setModalAberto(true)
  }

  function abrirEdicao(tutor: Tutor) {
    setEditando(tutor)
    setErroApi('')
    reset({
      nome: tutor.nome,
      cpf: formatarCpf(tutor.cpf),
      email: tutor.email,
      telefone: formatarTelefone(tutor.telefone),
      endereco: tutor.endereco ?? '',
      senha: '',
      ativo: tutor.ativo ?? true,
    })
    setModalAberto(true)
  }

  async function abrirDetalhe(tutor: Tutor) {
    setDetalhe(tutor)
    setAnimais([])
    setCarregandoAnimais(true)
    try {
      const { data } = await animaisApi.porTutor(tutor.id)
      setAnimais(data)
    } catch {
      setAnimais([])
    } finally {
      setCarregandoAnimais(false)
    }
  }

  useEffect(() => {
    if (!detalhe) return
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape' && !animalAberto) setDetalhe(null)
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [detalhe, animalAberto])

  function abrirNovoAnimal() {
    setAnimalEditando(null)
    setAnimalForm(animalVazio)
    setErroAnimal('')
    setAnimalAberto(true)
  }

  function abrirEdicaoAnimal(animal: Animal) {
    setAnimalEditando(animal)
    setAnimalForm({
      nome: animal.nome,
      especie: animal.especie,
      raca: animal.raca ?? '',
      sexo: animal.sexo ?? '',
      dataNascimento: animal.dataNascimento ?? '',
    })
    setErroAnimal('')
    setAnimalAberto(true)
  }

  async function recarregarAnimais(tutorId: number) {
    const { data } = await animaisApi.porTutor(tutorId)
    setAnimais(data)
  }

  async function salvarAnimal(evento: React.FormEvent) {
    evento.preventDefault()
    if (!detalhe) return
    setErroAnimal('')
    if (animalForm.nome.trim().length < 2) {
      setErroAnimal('Informe o nome do animal.')
      return
    }
    if (!animalForm.especie) {
      setErroAnimal('Selecione a espécie.')
      return
    }
    setSalvandoAnimal(true)
    try {
      const payload = {
        nome: animalForm.nome.trim(),
        especie: animalForm.especie,
        raca: animalForm.raca.trim() || null,
        sexo: animalForm.sexo || null,
        dataNascimento: animalForm.dataNascimento || null,
        tutorId: detalhe.id,
      }
      if (animalEditando) {
        await animaisApi.atualizar(animalEditando.id, payload)
      } else {
        await animaisApi.criar(payload)
      }
      mostrar(animalEditando ? 'Animal atualizado.' : 'Animal cadastrado.')
      setAnimalAberto(false)
      await recarregarAnimais(detalhe.id)
    } catch (error) {
      setErroAnimal(mensagemDeErro(error))
    } finally {
      setSalvandoAnimal(false)
    }
  }

  async function confirmarExclusaoAnimal() {
    if (!animalExcluindo || !detalhe) return
    try {
      await animaisApi.excluir(animalExcluindo.id)
      mostrar('Animal removido.')
      setAnimalExcluindo(null)
      await recarregarAnimais(detalhe.id)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    }
  }

  async function salvar(dadosForm: Formulario) {
    setSalvando(true)
    setErroApi('')
    const payload = {
      nome: dadosForm.nome.trim(),
      cpf: dadosForm.cpf.replace(/\D/g, ''),
      email: dadosForm.email.trim(),
      telefone: dadosForm.telefone.trim(),
      endereco: dadosForm.endereco?.trim() || null,
      senha: dadosForm.senha?.trim() || undefined,
      ativo: dadosForm.ativo,
    }
    try {
      if (editando) {
        await tutoresApi.atualizar(editando.id, payload)
        mostrar('Tutor atualizado com sucesso.')
      } else {
        await tutoresApi.criar(payload)
        mostrar('Tutor cadastrado com sucesso.')
      }
      setModalAberto(false)
      await carregar()
    } catch (error) {
      setErroApi(mensagemDeErro(error))
      const campos = camposDeErro(error)
      Object.entries(campos).forEach(([campo, mensagem]) => {
        if (campo in vazio) setError(campo as keyof Formulario, { message: mensagem })
      })
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarExclusao() {
    if (!excluindo) return
    setSalvando(true)
    try {
      await tutoresApi.excluir(excluindo.id)
      mostrar('Tutor excluído.')
      setExcluindo(null)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Tutores"
        descricao="Responsáveis pelos animais atendidos na clínica."
        acao={
          podeEditar && (
            <Botao onClick={abrirNovo}>
              <Plus className="h-4 w-4" /> Novo tutor
            </Botao>
          )
        }
      />

      <Cartao>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <Busca valor={termo} onChange={(v) => { setTermo(v); setPagina(0) }} placeholder="Buscar por nome, CPF ou e-mail" />
          <span className="text-xs text-slate-500">Cadastro e manutenção de tutores (REQ04)</span>
        </div>

        {carregando ? (
          <Carregando />
        ) : !dados || dados.content.length === 0 ? (
          <Vazio
            titulo="Nenhum tutor encontrado"
            descricao={termo ? 'Tente outro termo de busca.' : 'Cadastre o primeiro tutor para começar.'}
            acao={podeEditar && !termo ? <Botao onClick={abrirNovo}>Cadastrar tutor</Botao> : undefined}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs tracking-wide text-slate-500 uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Nome</th>
                    <th scope="col" className="px-4 py-3 font-medium">CPF</th>
                    <th scope="col" className="px-4 py-3 font-medium">Contato</th>
                    <th scope="col" className="px-4 py-3 font-medium">Portal</th>
                    <th scope="col" className="px-4 py-3 font-medium">Endereço</th>
                    {podeEditar && <th scope="col" className="px-4 py-3 text-right font-medium">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dados.content.map((tutor) => (
                    <tr
                      key={tutor.id}
                      onClick={() => abrirDetalhe(tutor)}
                      className="cursor-pointer transition-colors hover:bg-board/60"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            abrirDetalhe(tutor)
                          }}
                          className="text-left font-medium text-ink underline-offset-4 hover:underline"
                          aria-label={`Abrir informações de ${tutor.nome}`}
                        >
                          {tutor.nome}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatarCpf(tutor.cpf)}</td>
                      <td className="px-4 py-3">
                        <p className="text-slate-700">{formatarTelefone(tutor.telefone)}</p>
                        <p className="text-xs text-slate-500">{tutor.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tom={tutor.portalConfigurado ? 'verde' : 'ambar'}>
                          {tutor.portalConfigurado ? 'Ativo' : 'Sem senha'}
                        </Badge>
                      </td>
                      <td className="max-w-56 px-4 py-3 text-slate-500">
                        <span className="line-clamp-1">{tutor.endereco || '—'}</span>
                      </td>
                      {podeEditar && (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                abrirEdicao(tutor)
                              }}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-brand-700"
                              aria-label={`Editar ${tutor.nome}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                setExcluindo(tutor)
                              }}
                              className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Excluir ${tutor.nome}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacao
              pagina={dados.page}
              totalPaginas={dados.totalPages}
              totalElementos={dados.totalElements}
              onAnterior={() => setPagina((p) => Math.max(0, p - 1))}
              onProxima={() => setPagina((p) => p + 1)}
            />
          </>
        )}
      </Cartao>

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
            aria-label={`Informações de ${detalhe.nome}`}
            className="relative flex h-full w-full max-w-[420px] flex-col rounded-l-2xl border-l border-hair bg-white shadow-[-24px_0_60px_-40px_rgba(38,48,44,0.45)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-hair px-5 pt-4 pb-3.5">
              <div className="min-w-0">
                <h2 className="truncate text-[22px] leading-tight font-bold tracking-[-0.025em]">
                  {detalhe.nome}
                </h2>
                <p className="mt-1 text-[12px] text-muted">
                  Tutor desde {formatarData(detalhe.criadoEm)}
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
                  ['CPF', formatarCpf(detalhe.cpf)],
                  ['Telefone', formatarTelefone(detalhe.telefone)],
                  ['E-mail', detalhe.email],
                  ['Endereço', detalhe.endereco || 'Não informado'],
                ].map(([rotulo, valor]) => (
                  <div
                    key={rotulo}
                    className="grid grid-cols-[96px_1fr] gap-2.5 border-b border-hair-soft py-2 text-[12.5px] last:border-0"
                  >
                    <dt className="text-[11.5px] text-muted">{rotulo}</dt>
                    <dd className="m-0 break-words">{valor}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-4 flex flex-wrap items-center gap-2 text-[12px]">
                <Badge tom={detalhe.portalConfigurado ? 'verde' : 'ambar'}>
                  {detalhe.portalConfigurado ? 'Portal ativo' : 'Sem senha no portal'}
                </Badge>
                {detalhe.consentimentoEm && (
                  <Badge tom="azul">
                    LGPD aceito em {formatarData(detalhe.consentimentoEm)}
                  </Badge>
                )}
              </div>

              <section className="mt-5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-[12px] font-semibold">
                    <PawPrint className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                    Animais ({animais.length})
                  </h3>
                  {podeEditar && (
                    <button
                      type="button"
                      onClick={abrirNovoAnimal}
                      className="flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 transition-colors hover:bg-brand-100"
                    >
                      <Plus className="h-3 w-3" /> Adicionar
                    </button>
                  )}
                </div>

                {carregandoAnimais ? (
                  <p className="text-[12px] text-muted">Carregando animais...</p>
                ) : animais.length === 0 ? (
                  <p className="text-[12px] text-muted">Nenhum animal cadastrado para este tutor.</p>
                ) : (
                  <ul className="divide-y divide-hair-soft border-y border-hair-soft">
                    {animais.map((animal) => (
                      <li key={animal.id} className="flex items-center gap-2 py-2">
                        <Link
                          to={`${baseProntuario}/animais/${animal.id}/${baseProntuario ? 'historico' : 'prontuario'}`}
                          className="min-w-0 flex-1 transition-colors hover:text-brand-700"
                        >
                          <span className="block truncate text-[13px] font-medium underline-offset-4 hover:underline">
                            {animal.nome}
                          </span>
                          <span className="block truncate text-[11px] text-muted">
                            {[animal.especie, animal.raca].filter(Boolean).join(', ')}
                          </span>
                        </Link>
                        {podeEditar && (
                          <div className="flex flex-none gap-0.5">
                            <button
                              type="button"
                              onClick={() => abrirEdicaoAnimal(animal)}
                              className="grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-board hover:text-brand-700"
                              aria-label={`Editar ${animal.nome}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setAnimalExcluindo(animal)}
                              className="grid h-7 w-7 place-items-center rounded-lg text-muted transition-colors hover:bg-[#f8ecea] hover:text-alerta"
                              aria-label={`Remover ${animal.nome}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {podeEditar && (
              <footer className="flex gap-2 border-t border-hair px-5 py-3.5">
                <Botao
                  variante="contorno"
                  className="flex-1"
                  onClick={() => {
                    const tutor = detalhe
                    setDetalhe(null)
                    abrirEdicao(tutor)
                  }}
                >
                  <Pencil className="h-4 w-4" /> Editar
                </Botao>
                <Botao
                  variante="perigo"
                  onClick={() => {
                    const tutor = detalhe
                    setDetalhe(null)
                    setExcluindo(tutor)
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Excluir
                </Botao>
              </footer>
            )}
          </aside>
        </div>
      )}

      <Modal
        aberto={animalAberto}
        onFechar={() => setAnimalAberto(false)}
        titulo={animalEditando ? 'Editar animal' : 'Novo animal'}
        descricao={detalhe ? `Vinculado a ${detalhe.nome}` : undefined}
      >
        <form onSubmit={salvarAnimal} className="space-y-4" noValidate>
          <Campo label="Nome do animal" obrigatorio>
            <Entrada
              value={animalForm.nome}
              onChange={(e) => setAnimalForm({ ...animalForm, nome: e.target.value })}
              placeholder="Thor"
              maxLength={120}
              autoFocus
            />
          </Campo>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Espécie" obrigatorio>
              <Selecao
                value={animalForm.especie}
                onChange={(e) => setAnimalForm({ ...animalForm, especie: e.target.value })}
              >
                {especies.map((especie) => (
                  <option key={especie} value={especie}>
                    {especie}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo label="Raça">
              <Entrada
                value={animalForm.raca}
                onChange={(e) => setAnimalForm({ ...animalForm, raca: e.target.value })}
                placeholder="Golden Retriever"
                maxLength={60}
              />
            </Campo>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Sexo">
              <Selecao
                value={animalForm.sexo}
                onChange={(e) => setAnimalForm({ ...animalForm, sexo: e.target.value })}
              >
                <option value="">Não informado</option>
                <option value="Macho">Macho</option>
                <option value="Fêmea">Fêmea</option>
              </Selecao>
            </Campo>
            <Campo label="Data de nascimento">
              <Entrada
                type="date"
                max={hojeIso()}
                value={animalForm.dataNascimento}
                onChange={(e) => setAnimalForm({ ...animalForm, dataNascimento: e.target.value })}
              />
            </Campo>
          </div>

          {erroAnimal && (
            <div
              role="alert"
              className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
            >
              {erroAnimal}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Botao type="button" variante="contorno" onClick={() => setAnimalAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={salvandoAnimal}>
              Salvar
            </Botao>
          </div>
        </form>
      </Modal>

      <Confirmacao
        aberto={!!animalExcluindo}
        titulo="Remover animal"
        mensagem={
          animalExcluindo
            ? `Remover ${animalExcluindo.nome}? O histórico e as vacinas deixam de aparecer.`
            : ''
        }
        onConfirmar={confirmarExclusaoAnimal}
        onCancelar={() => setAnimalExcluindo(null)}
      />

      <Modal
        aberto={modalAberto}
        onFechar={() => setModalAberto(false)}
        titulo={editando ? 'Editar tutor' : 'Novo tutor'}
        descricao="Dados do responsável pelo animal."
      >
        <form onSubmit={handleSubmit(salvar)} className="space-y-4" noValidate>
          <Campo label="Nome completo" erro={errors.nome?.message} obrigatorio>
            <Entrada placeholder="Ana Paula Souza" {...register('nome')} />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="CPF" erro={errors.cpf?.message} obrigatorio>
              <Entrada
                placeholder="000.000.000-00"
                {...register('cpf', {
                  onChange: (e) => setValue('cpf', formatarCpf(e.target.value)),
                })}
              />
            </Campo>
            <Campo label="Telefone" erro={errors.telefone?.message} obrigatorio>
              <Entrada
                placeholder="(71) 90000-0000"
                {...register('telefone', {
                  onChange: (e) => setValue('telefone', formatarTelefone(e.target.value)),
                })}
              />
            </Campo>
          </div>
          <Campo label="E-mail" erro={errors.email?.message} obrigatorio>
            <Entrada type="email" placeholder="tutor@email.com" {...register('email')} />
          </Campo>
          <Campo label="Endereço" erro={errors.endereco?.message}>
            <AreaTexto placeholder="Rua, número, bairro - cidade" rows={2} {...register('endereco')} />
          </Campo>
          <Campo
            label={editando ? 'Nova senha do portal (opcional)' : 'Senha do portal do cliente'}
            erro={errors.senha?.message}
          >
            <Entrada
              type="password"
              placeholder="Mínimo 6 caracteres"
              autoComplete="new-password"
              {...register('senha')}
            />
          </Campo>
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register('ativo')} />
            Tutor ativo (pode acessar o portal do cliente)
          </label>

          {erroApi && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erroApi}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Botao type="button" variante="contorno" onClick={() => setModalAberto(false)}>
              Cancelar
            </Botao>
            <Botao type="submit" carregando={salvando}>
              {editando ? 'Salvar alterações' : 'Cadastrar tutor'}
            </Botao>
          </div>
        </form>
      </Modal>

      <Confirmacao
        aberto={!!excluindo}
        titulo="Excluir tutor"
        mensagem={`Deseja excluir o tutor ${excluindo?.nome ?? ''}? Tutores com animais cadastrados não podem ser excluídos.`}
        onConfirmar={confirmarExclusao}
        onCancelar={() => setExcluindo(null)}
        carregando={salvando}
      />
    </>
  )
}
