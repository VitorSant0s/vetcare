import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../context/AuthContext'
import { Carregando } from './ui'
import type { Perfil } from '../types'

export function RotaProtegida() {  const { usuario, carregando } = useAuth()
  const location = useLocation()

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Carregando texto="Validando sessão..." />
      </div>
    )
  }
  if (!usuario) {
    return <Navigate to="/login" state={{ de: location.pathname }} replace />
  }
  // A recepção tem porta e casca próprias; não circula pelo layout interno.
  if (usuario.perfil === 'RECEPCIONISTA') {
    return <Navigate to="/recepcao" replace />
  }
  // O veterinário tem uma árvore de rotas própria, toda sob /veterinario.
  if (usuario.perfil === 'VETERINARIO') {
    const destino = destinoVeterinario(location.pathname)
    if (destino) return <Navigate to={destino} replace />
  }
  return <Outlet />
}

function destinoVeterinario(caminho: string): string | null {
  if (caminho === '/agenda') return '/veterinario/agenda'
  if (caminho === '/pacientes') return '/veterinario/pacientes'
  if (caminho === '/prontuarios') return '/veterinario/prontuarios'
  const animal = caminho.match(/^\/animais\/(\d+)\/prontuario$/)
  if (animal) return `/veterinario/animais/${animal[1]}/prontuario`
  const compartilhado = caminho.match(/^\/prontuarios\/compartilhado\/(.+)$/)
  if (compartilhado) return `/veterinario/prontuarios/compartilhado/${compartilhado[1]}`
  return null
}

/**
 * Área da recepção: sessão própria de entrada e perfil restrito.
 * Administrador pode entrar para dar suporte.
 */
export function RotaRecepcao() {
  const { usuario, carregando } = useAuth()

  if (carregando) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Carregando texto="Validando sessão..." />
      </div>
    )
  }
  if (!usuario) {
    return <Navigate to="/recepcao/login" replace />
  }
  if (usuario.perfil !== 'RECEPCIONISTA' && usuario.perfil !== 'ADMINISTRADOR') {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <p className="text-lg font-semibold">Acesso restrito</p>
        <p className="mt-2 text-sm text-muted">
          Esta área é da recepção. Use o portal do seu perfil.
        </p>
      </div>
    )
  }
  return <Outlet />
}

export function RotaPerfil({ perfil, children }: { perfil: Perfil; children: ReactNode }) {
  const { usuario } = useAuth()
  if (usuario?.perfil !== perfil) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <p className="text-lg font-semibold text-slate-800">Acesso restrito</p>
        <p className="mt-2 text-sm text-slate-500">
          Seu perfil não tem permissão para acessar esta área.
        </p>
      </div>
    )
  }
  return <>{children}</>
}

/**
 * Mesmo login para todos; após autenticar, o usuário é levado ao portal do seu perfil.
 */
export function RedirecionarPortal() {
  const { usuario } = useAuth()
  if (!usuario) return <Navigate to="/login" replace />
  const destino = portalDoPerfil(usuario.perfil)
  return <Navigate to={destino} replace />
}

export function RotaPapeis({ papeis, children }: { papeis: Perfil[]; children: ReactNode }) {
  const { usuario } = useAuth()
  if (!usuario || !papeis.includes(usuario.perfil)) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20 text-center">
        <p className="text-lg font-semibold text-slate-800">Acesso restrito</p>
        <p className="mt-2 text-sm text-slate-500">
          Seu perfil não tem permissão para acessar esta área.
        </p>
      </div>
    )
  }
  return <>{children}</>
}

export function portalDoPerfil(perfil: Perfil): string {
  if (perfil === 'RECEPCIONISTA') return '/recepcao'
  return portalPorPerfil[perfil]
}

const portalPorPerfil: Record<Perfil, string> = {
  ADMINISTRADOR: '/portal/admin',
  RECEPCIONISTA: '/portal/recepcao',
  VETERINARIO: '/veterinario',
}
