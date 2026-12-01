import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BellRing, CheckCheck, ChevronDown, LogOut, Search, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { alertasApi } from '../../lib/api'
import { formatarDataHora } from '../../lib/format'
import type { Alerta } from '../../types'
import { Badge, Carregando } from '../ui'
import { ETAPA_LABEL } from '../agenda/etapas'
import { useTrappingFocus } from '../../lib/useTrappingFocus'

type Busca = { termo: string; setTermo: (termo: string) => void }

const BuscaContext = createContext<Busca>({ termo: '', setTermo: () => {} })

export function useBuscaRecepcao() {
  return useContext(BuscaContext)
}

function iniciais(nome?: string) {
  if (!nome) return '?'
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

export function LayoutRecepcao() {
  const { usuario, sair } = useAuth()
  const { pathname } = useLocation()
  const noDia = pathname === '/recepcao' || pathname === '/recepcao/dia'
  const [termo, setTermo] = useState('')
  const [agora, setAgora] = useState(() => new Date())
  const [naoLidos, setNaoLidos] = useState(0)
  const [gaveta, setGaveta] = useState(false)
  const [maisAberto, setMaisAberto] = useState(false)
  const maisRef = useRef<HTMLDivElement>(null)
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [carregandoAlertas, setCarregandoAlertas] = useState(false)
  const gavetaRef = useRef<HTMLElement>(null)

  useTrappingFocus(gaveta, gavetaRef)

  useEffect(() => {
    const timer = window.setInterval(() => setAgora(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let ativo = true
    const buscar = () =>
      alertasApi
        .contarNaoLidos()
        .then(({ data }) => {
          if (ativo) setNaoLidos(data.naoLidos)
        })
        .catch(() => {})
    buscar()
    const timer = window.setInterval(buscar, 30000)
    return () => {
      ativo = false
      window.clearInterval(timer)
    }
  }, [])

  async function abrirGaveta() {
    setGaveta(true)
    setCarregandoAlertas(true)
    try {
      const { data } = await alertasApi.listar()
      setAlertas(data)
    } catch {
      setAlertas([])
    } finally {
      setCarregandoAlertas(false)
    }
  }

  async function marcarLido(id: number) {
    try {
      await alertasApi.ler(id)
      setAlertas((atual) => atual.map((a) => (a.id === id ? { ...a, lido: true } : a)))
      setNaoLidos((n) => Math.max(0, n - 1))
    } catch {
      /* silencioso: a gaveta é um atalho, não bloqueia o balcão */
    }
  }

  async function marcarTodos() {
    try {
      await alertasApi.lerTodos()
      setAlertas((atual) => atual.map((a) => ({ ...a, lido: true })))
      setNaoLidos(0)
    } catch {
      /* idem */
    }
  }

  useEffect(() => {
    if (!maisAberto) return
    function fecharAoClicar(e: MouseEvent) {
      if (!maisRef.current?.contains(e.target as Node)) setMaisAberto(false)
    }
    function fecharAoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') setMaisAberto(false)
    }
    document.addEventListener('mousedown', fecharAoClicar)
    document.addEventListener('keydown', fecharAoTeclar)
    return () => {
      document.removeEventListener('mousedown', fecharAoClicar)
      document.removeEventListener('keydown', fecharAoTeclar)
    }
  }, [maisAberto])

  useEffect(() => {
    if (!gaveta) return
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') setGaveta(false)
    }
    document.addEventListener('keydown', aoTeclar)
    window.setTimeout(() => gavetaRef.current?.focus(), 0)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [gaveta])

  const hoje = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  }).format(agora)
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(agora)

  function sairDoSistema() {
    void sair()
  }

  return (
    <BuscaContext.Provider value={{ termo, setTermo }}>
      <div className="min-h-screen bg-wall">
        <a
          href="#conteudo"
          className="sr-only z-[70] bg-ink px-4 py-2 text-[13px] font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Pular para o conteúdo
        </a>

        <header className="sticky top-0 z-30 border-b border-hair bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4 lg:px-6">
            <Link to="/recepcao" className="flex items-baseline gap-2">
              <span className="text-[18px] leading-none font-bold tracking-[-0.02em]">VetCare</span>
              <span className="hidden text-[11.5px] text-muted sm:block">Recepção</span>
            </Link>

            <span className="hidden items-baseline gap-2 border-l border-hair pl-4 text-[12px] text-muted xl:flex">
              <span className="first-letter:uppercase">{hoje}</span>
              <span className="font-medium text-ink tabular">{hora}</span>
            </span>

            <nav aria-label="Seções da recepção" className="flex items-center gap-1">
              <NavLink
                to="/recepcao"
                end
                className={({ isActive }) =>
                  [
                    'rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors',
                    isActive
                      ? 'bg-brand-50 font-medium text-brand-700'
                      : 'text-muted hover:bg-board hover:text-ink',
                  ].join(' ')
                }
              >
                Dia
              </NavLink>
              <NavLink
                to="/recepcao/tutores"
                className={({ isActive }) =>
                  [
                    'rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors',
                    isActive
                      ? 'bg-brand-50 font-medium text-brand-700'
                      : 'text-muted hover:bg-board hover:text-ink',
                  ].join(' ')
                }
              >
                Tutores
              </NavLink>
              <NavLink
                to="/recepcao/vacinas"
                className={({ isActive }) =>
                  [
                    'rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors',
                    isActive
                      ? 'bg-brand-50 font-medium text-brand-700'
                      : 'text-muted hover:bg-board hover:text-ink',
                  ].join(' ')
                }
              >
                Vacinas
              </NavLink>

              <div ref={maisRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMaisAberto((v) => !v)}
                  aria-expanded={maisAberto}
                  aria-haspopup="menu"
                  className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12.5px] text-muted transition-colors hover:bg-board hover:text-ink"
                >
                  Mais
                  <ChevronDown
                    className={['h-3.5 w-3.5 transition-transform', maisAberto ? 'rotate-180' : ''].join(' ')}
                    aria-hidden="true"
                  />
                </button>

                {maisAberto && (
                  <div
                    role="menu"
                    className="absolute top-full left-0 z-50 mt-1 w-48 rounded-lg border border-hair bg-white p-1 shadow-[0_16px_40px_-24px_rgba(38,48,44,0.45)]"
                  >
                    {[
                      ['/recepcao/solicitacoes', 'Solicitações'],
                      ['/recepcao/financeiro', 'Financeiro'],
                    ].map(([para, rotulo]) => (
                      <NavLink
                        key={para}
                        to={para}
                        role="menuitem"
                        onClick={() => setMaisAberto(false)}
                        className={({ isActive }) =>
                          [
                            'block rounded-md px-2.5 py-2 text-[12.5px] transition-colors',
                            isActive
                              ? 'bg-brand-50 font-medium text-brand-700'
                              : 'text-ink hover:bg-board',
                          ].join(' ')
                        }
                      >
                        {rotulo}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            <label
              className={[
                'ml-auto flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-hair bg-board px-3 sm:max-w-[340px]',
                noDia ? '' : 'invisible',
              ].join(' ')}
              aria-hidden={noDia ? undefined : true}
            >
              <Search className="h-3.5 w-3.5 flex-none text-muted" aria-hidden="true" />
              <input
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
                placeholder="Buscar animal ou tutor"
                aria-label="Buscar no quadro de hoje"
                className="w-full border-0 bg-transparent text-[13px] outline-none placeholder:text-[#76817c]"
              />
              {termo && (
                <button
                  type="button"
                  onClick={() => setTermo('')}
                  className="grid h-5 w-5 flex-none place-items-center rounded-full text-muted hover:bg-white"
                  aria-label="Limpar busca"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </label>

            <button
              type="button"
              onClick={abrirGaveta}
              className="relative grid h-9 w-9 flex-none place-items-center rounded-lg text-muted transition-colors hover:bg-board hover:text-ink"
              aria-label={naoLidos > 0 ? `Alertas, ${naoLidos} não lidos` : 'Alertas'}
            >
              <BellRing className="h-4 w-4" />
              {naoLidos > 0 && (
                <span
                  className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-alerta px-1 text-[10px] font-semibold text-white"
                  aria-hidden="true"
                >
                  {naoLidos > 9 ? '9+' : naoLidos}
                </span>
              )}
            </button>

            <div className="hidden items-center gap-2 border-l border-hair pl-3 sm:flex">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-brand-100 text-[10px] font-semibold text-brand-700">
                {iniciais(usuario?.nome)}
              </span>
              <span className="hidden text-[12px] font-medium md:block">
                {usuario?.nome.split(' ')[0]}
              </span>
              <button
                type="button"
                onClick={sairDoSistema}
                className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-board hover:text-ink"
                aria-label="Sair do sistema"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </header>

        <main id="conteudo" className="mx-auto w-full max-w-[1600px] px-4 py-4 lg:px-6">
          <Outlet />
        </main>

        {gaveta && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <div
              className="absolute inset-0 bg-ink/15 backdrop-blur-[1px]"
              onClick={() => setGaveta(false)}
              aria-hidden="true"
            />
            <aside
              ref={gavetaRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Alertas da recepção"
              className="relative flex h-full w-full max-w-[380px] flex-col rounded-l-2xl border-l border-hair bg-white shadow-[-24px_0_60px_-40px_rgba(38,48,44,0.45)] outline-none"
            >
              <header className="flex items-start justify-between gap-3 border-b border-hair px-5 py-4">
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.02em]">Alertas</h2>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {naoLidos} {naoLidos === 1 ? 'não lido' : 'não lidos'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGaveta(false)}
                  className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-board"
                  aria-label="Fechar alertas"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>

              <div className="flex-1 overflow-y-auto">
                {carregandoAlertas ? (
                  <Carregando />
                ) : alertas.length === 0 ? (
                  <p className="px-5 py-8 text-center text-[12.5px] text-muted">
                    Nada acima do limite agora.
                  </p>
                ) : (
                  <ul className="divide-y divide-hair-soft">
                    {alertas.map((alerta) => (
                      <li
                        key={alerta.id}
                        className={[
                          'px-5 py-3',
                          alerta.lido ? '' : 'border-l-[3px] border-atencao bg-[#fdf8ee]',
                        ].join(' ')}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-medium">{alerta.animalNome}</p>
                          <Badge tom="ambar">{ETAPA_LABEL[alerta.etapa]}</Badge>
                        </div>
                        <p className="mt-1 text-[12px] text-ink/80">{alerta.mensagem}</p>
                        <div className="mt-1 flex items-center justify-between gap-3">
                          <span className="text-[10.5px] text-muted">
                            {formatarDataHora(alerta.criadoEm)}
                          </span>
                          {!alerta.lido && (
                            <button
                              type="button"
                              onClick={() => marcarLido(alerta.id)}
                              className="text-[11px] font-medium text-brand-700 underline underline-offset-2"
                            >
                              Marcar como lido
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <footer className="border-t border-hair px-5 py-3">
                <button
                  type="button"
                  onClick={marcarTodos}
                  disabled={naoLidos === 0}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-hair text-[12.5px] font-medium transition-colors hover:bg-board disabled:opacity-40"
                >
                  <CheckCheck className="h-4 w-4" /> Marcar todos como lidos
                </button>
              </footer>
            </aside>
          </div>
        )}
      </div>
    </BuscaContext.Provider>
  )
}
