import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3,
  BellRing,
  Settings,
  Siren,
  CalendarDays,
  CalendarRange,
  Clock,
  FileText,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PawPrint,
  ScrollText,
  ShieldCheck,
  Stethoscope,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Perfil } from '../types'
import { clsx } from 'clsx'
import { useAuth } from '../context/AuthContext'
import { alertasApi } from '../lib/api'

type ItemNav = {
  para: string
  paraVeterinario?: string
  rotulo: string
  icone: LucideIcon
  papeis?: Perfil[]
}

const grupos: { rotulo: string; itens: ItemNav[] }[] = [
  {
    rotulo: 'Clínica',
    itens: [
      { para: '/portal', paraVeterinario: '/veterinario', rotulo: 'Início', icone: LayoutDashboard },
      {
        para: '/agenda',
        paraVeterinario: '/veterinario/agenda',
        rotulo: 'Agenda',
        icone: CalendarDays,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA', 'VETERINARIO'],
      },
      {
        para: '/tutores',
        rotulo: 'Tutores',
        icone: Users,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/animais',
        rotulo: 'Animais',
        icone: PawPrint,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/veterinario/pacientes',
        rotulo: 'Meus pacientes',
        icone: PawPrint,
        papeis: ['VETERINARIO'],
      },
      {
        para: '/veterinario/prontuarios',
        rotulo: 'Prontuários',
        icone: FileText,
        papeis: ['VETERINARIO'],
      },
      {
        para: '/veterinario/horarios',
        rotulo: 'Meus horários',
        icone: Clock,
        papeis: ['VETERINARIO'],
      },
      {
        para: '/veterinario/semana',
        rotulo: 'Minha semana',
        icone: CalendarRange,
        papeis: ['VETERINARIO'],
      },
      {
        para: '/veterinario/pagamentos',
        rotulo: 'Pagamentos',
        icone: Wallet,
        papeis: ['VETERINARIO'],
      },
      {
        para: '/veterinarios',
        rotulo: 'Veterinários',
        icone: Stethoscope,
        papeis: ['ADMINISTRADOR'],
      },
    ],
  },
  {
    rotulo: 'Operação',
    itens: [
      {
        para: '/solicitacoes',
        rotulo: 'Solicitações',
        icone: Inbox,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/financeiro',
        rotulo: 'Financeiro',
        icone: Wallet,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/relatorios',
        rotulo: 'Relatórios',
        icone: BarChart3,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/alertas',
        rotulo: 'Alertas',
        icone: Siren,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
      {
        para: '/notificacoes',
        rotulo: 'Notificações',
        icone: BellRing,
        papeis: ['ADMINISTRADOR', 'RECEPCIONISTA'],
      },
    ],
  },
  {
    rotulo: 'Administração',
    itens: [
      { para: '/usuarios', rotulo: 'Usuários', icone: ShieldCheck, papeis: ['ADMINISTRADOR'] },
      { para: '/auditoria', rotulo: 'Auditoria', icone: ScrollText, papeis: ['ADMINISTRADOR'] },
      { para: '/configuracoes', rotulo: 'Configurações', icone: Settings, papeis: ['ADMINISTRADOR'] },
    ],
  },
]

const rotulosDeRota: Record<string, string> = {
  '/portal': 'Início',
  '/portal/admin': 'Início',
  '/veterinario': 'Início',
  '/veterinario/agenda': 'Agenda',
  '/veterinario/pacientes': 'Meus pacientes',
  '/veterinario/prontuarios': 'Prontuários',
  '/veterinario/horarios': 'Meus horários',
  '/veterinario/semana': 'Minha semana',
  '/veterinario/pagamentos': 'Pagamentos',
  '/agenda': 'Agenda',
  '/tutores': 'Tutores',
  '/animais': 'Animais',
  '/veterinarios': 'Veterinários',
  '/solicitacoes': 'Solicitações',
  '/financeiro': 'Financeiro',
  '/relatorios': 'Relatórios',
  '/notificacoes': 'Notificações',
  '/alertas': 'Alertas',
  '/configuracoes': 'Configurações',
  '/usuarios': 'Usuários',
  '/auditoria': 'Auditoria',
}

function iniciais(nome?: string) {
  if (!nome) return '?'
  const partes = nome.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '') + (partes.length > 1 ? partes[partes.length - 1][0] : '')).toUpperCase()
}

function migalha(caminho: string) {
  if (rotulosDeRota[caminho]) return [rotulosDeRota[caminho]]
  if (/^\/(veterinario\/)?animais\/[^/]+\/prontuario$/.test(caminho)) {
    return ['Animais', 'Prontuário']
  }
  if (caminho.startsWith('/veterinario/prontuarios/compartilhado')) {
    return ['Prontuários', 'Compartilhado']
  }
  return ['VetCare']
}

export function Layout() {
  const { usuario, sair } = useAuth()
  const { pathname } = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)
  const [naoLidos, setNaoLidos] = useState(0)
  const menuRef = useRef<HTMLElement>(null)
  const botaoMenuRef = useRef<HTMLButtonElement>(null)

  const visiveis = grupos
    .map((grupo) => ({
      ...grupo,
      itens: grupo.itens.filter(
        (item) => !item.papeis || (usuario && item.papeis.includes(usuario.perfil)),
      ),
    }))
    .filter((grupo) => grupo.itens.length > 0)

  const trilha = migalha(pathname)
  const inicio = usuario?.perfil === 'VETERINARIO' ? '/veterinario' : '/portal'

  useEffect(() => {
    if (usuario?.perfil !== 'ADMINISTRADOR' && usuario?.perfil !== 'RECEPCIONISTA') return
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
  }, [usuario?.perfil])

  const hoje = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).format(new Date())

  const conteudoLateral = (
    <>
      <div className="px-4 pt-4 pb-1">
        <Link to={inicio} className="block text-[19px] leading-none font-bold tracking-[-0.015em]">
          VetCare
        </Link>
        <span className="mt-1 block text-[11px] text-muted">Clínica veterinária</span>
      </div>

      <nav className="mt-4 flex-1 overflow-y-auto pb-4" aria-label="Principal">
        {visiveis.map((grupo) => (
          <div key={grupo.rotulo} className="mt-4 px-2.5">
            <p className="px-2 pb-1 text-[10.5px] text-muted">{grupo.rotulo}</p>
            {grupo.itens.map(({ para, paraVeterinario, rotulo }) => {
              const destino = usuario?.perfil === 'VETERINARIO' && paraVeterinario
                ? paraVeterinario
                : para
              return (
              <NavLink
                key={destino}
                to={destino}
                end={destino === '/veterinario'}
                onClick={() => setMenuAberto(false)}
                className={({ isActive }) =>
                  clsx(
                    'block rounded-lg px-2.5 py-[7px] text-[13px] font-medium transition-colors',
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-[#4a544f] hover:bg-board hover:text-ink',
                  )
                }
              >
                {rotulo}
              </NavLink>
              )
            })}
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-2.5 border-t border-hair px-3.5 pt-3 pb-3.5">
        <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-brand-100 text-[10.5px] font-semibold text-brand-700">
          {iniciais(usuario?.nome)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-medium">{usuario?.nome}</p>
          <p className="truncate text-[10.5px] text-muted">{usuario?.perfilDescricao}</p>
        </div>
        <button
          onClick={sair}
          className="grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-board hover:text-ink"
          aria-label="Sair do sistema"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>
    </>
  )

  useEffect(() => {
    if (!menuAberto) return
    const focaveis = () =>
      Array.from(
        menuRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? [],
      )
    window.setTimeout(() => focaveis()[0]?.focus(), 0)

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        setMenuAberto(false)
        return
      }
      if (evento.key !== 'Tab') return
      const elementos = focaveis()
      if (elementos.length === 0) return
      const primeiro = elementos[0]
      const ultimo = elementos[elementos.length - 1]
      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault()
        ultimo.focus()
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault()
        primeiro.focus()
      }
    }

    document.addEventListener('keydown', aoTeclar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      botaoMenuRef.current?.focus()
    }
  }, [menuAberto])

  return (
    <div className="min-h-screen bg-wall">
      <a
        href="#conteudo"
        className="sr-only z-[70] bg-ink px-4 py-2 text-[13px] font-medium text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>

      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside
          id="menu-principal"
          className="sticky top-0 hidden h-screen flex-col border-r border-hair bg-white lg:flex"
        >
          {conteudoLateral}
        </aside>

        {menuAberto && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-ink/30" onClick={() => setMenuAberto(false)} />
            <aside
              ref={menuRef}
              className="relative flex h-full w-[264px] flex-col border-r border-hair bg-white"
            >
              <button
                onClick={() => setMenuAberto(false)}
                className="absolute top-3.5 right-3 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-board"
                aria-label="Fechar menu"
              >
                <X className="h-4 w-4" />
              </button>
              {conteudoLateral}
            </aside>
          </div>
        )}

        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="sticky top-0 z-20 flex h-[52px] flex-none items-center gap-3 border-b border-hair bg-wall/85 px-4 backdrop-blur lg:px-6">
            <button
              ref={botaoMenuRef}
              onClick={() => setMenuAberto(true)}
              className="-ml-1.5 grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-board hover:text-ink lg:hidden"
              aria-label="Abrir menu"
              aria-expanded={menuAberto}
              aria-controls="menu-principal"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <nav aria-label="Trilha" className="flex min-w-0 items-center gap-2 text-[12.5px]">
              {trilha.map((parte, indice) => (
                <span key={parte} className="flex items-center gap-2">
                  {indice > 0 && (
                    <span aria-hidden="true" className="text-[#9aa39b]">
                      /
                    </span>
                  )}
                  <span className={indice === trilha.length - 1 ? 'font-medium' : 'text-muted'}>
                    {parte}
                  </span>
                </span>
              ))}
            </nav>

            <div className="ml-auto flex items-center gap-4">
              <span className="hidden text-[12px] text-muted sm:block">{hoje}</span>
              {(usuario?.perfil === 'ADMINISTRADOR' || usuario?.perfil === 'RECEPCIONISTA') && (
                <Link
                  to="/alertas"
                  className="relative grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-board hover:text-ink"
                  aria-label={
                    naoLidos > 0 ? `Alertas, ${naoLidos} não lidos` : 'Alertas, nenhum não lido'
                  }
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
                </Link>
              )}
            </div>
          </header>

          <main
            id="conteudo"
            className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 lg:px-6 lg:py-6"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}
