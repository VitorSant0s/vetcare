import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './components/Toast'
import { Layout } from './components/Layout'
import {
  RedirecionarPortal,
  RotaPapeis,
  RotaPerfil,
  RotaProtegida,
  RotaRecepcao,
} from './components/guards'
import { LayoutRecepcao } from './components/recepcao/LayoutRecepcao'
import { LoginRecepcao } from './pages/recepcao/LoginRecepcao'
import { LoginVeterinario } from './pages/veterinario/LoginVeterinario'
import { Login } from './pages/Login'
import { ClienteAuthProvider } from './context/ClienteAuthContext'
import { RotaCliente } from './components/cliente/guards'
import { LayoutCliente } from './components/cliente/LayoutCliente'
import { ClienteLogin } from './pages/cliente/ClienteLogin'
import { Privacidade } from './pages/Privacidade'
import { NaoEncontrado } from './pages/NaoEncontrado'


const RecepcaoDia = lazy(() => import('./pages/recepcao/Dia').then((m) => ({ default: m.RecepcaoDia })))
const RecepcaoVacinas = lazy(() =>
  import('./pages/recepcao/Vacinas').then((m) => ({ default: m.RecepcaoVacinas })),
)
const RecepcaoHistorico = lazy(() =>
  import('./pages/recepcao/Historico').then((m) => ({ default: m.RecepcaoHistorico })),
)
const RecepcaoFinanceiro = lazy(() =>
  import('./pages/recepcao/Financeiro').then((m) => ({ default: m.RecepcaoFinanceiro })),
)
const Agenda = lazy(() => import('./pages/Agenda').then((m) => ({ default: m.Agenda })))
const Tutores = lazy(() => import('./pages/Tutores').then((m) => ({ default: m.Tutores })))
const Animais = lazy(() => import('./pages/Animais').then((m) => ({ default: m.Animais })))
const Usuarios = lazy(() => import('./pages/Usuarios').then((m) => ({ default: m.Usuarios })))
const Veterinarios = lazy(() =>
  import('./pages/Veterinarios').then((m) => ({ default: m.Veterinarios })),
)
const ProntuarioAnimal = lazy(() =>
  import('./pages/Prontuario').then((m) => ({ default: m.ProntuarioAnimal })),
)
const Financeiro = lazy(() => import('./pages/Financeiro').then((m) => ({ default: m.Financeiro })))
const Relatorios = lazy(() => import('./pages/Relatorios').then((m) => ({ default: m.Relatorios })))
const Notificacoes = lazy(() =>
  import('./pages/Notificacoes').then((m) => ({ default: m.Notificacoes })),
)
const Solicitacoes = lazy(() =>
  import('./pages/Solicitacoes').then((m) => ({ default: m.Solicitacoes })),
)
const Pacientes = lazy(() => import('./pages/Pacientes').then((m) => ({ default: m.Pacientes })))
const Prontuarios = lazy(() =>
  import('./pages/Prontuarios').then((m) => ({ default: m.Prontuarios })),
)
const AuditoriaPage = lazy(() =>
  import('./pages/Auditoria').then((m) => ({ default: m.AuditoriaPage })),
)
const Alertas = lazy(() => import('./pages/Alertas').then((m) => ({ default: m.Alertas })))
const Configuracoes = lazy(() =>
  import('./pages/Configuracoes').then((m) => ({ default: m.Configuracoes })),
)
const PortalAdmin = lazy(() =>
  import('./pages/portal/PortalAdmin').then((m) => ({ default: m.PortalAdmin })),
)
const PortalVeterinario = lazy(() =>
  import('./pages/portal/PortalVeterinario').then((m) => ({ default: m.PortalVeterinario })),
)
const HorariosVeterinario = lazy(() =>
  import('./pages/veterinario/Horarios').then((m) => ({ default: m.HorariosVeterinario })),
)
const SemanaVeterinario = lazy(() =>
  import('./pages/veterinario/Semana').then((m) => ({ default: m.SemanaVeterinario })),
)
const PagamentosVeterinario = lazy(() =>
  import('./pages/veterinario/Pagamentos').then((m) => ({ default: m.PagamentosVeterinario })),
)
const PortalCliente = lazy(() =>
  import('./pages/cliente/PortalCliente').then((m) => ({ default: m.PortalCliente })),
)
const ProntuarioPet = lazy(() =>
  import('./pages/cliente/ProntuarioPet').then((m) => ({ default: m.ProntuarioPet })),
)

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-muted">Carregando…</div>}>
            <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/recepcao/login" element={<LoginRecepcao />} />
            <Route path="/veterinario/login" element={<LoginVeterinario />} />
            <Route element={<RotaRecepcao />}>
              <Route element={<LayoutRecepcao />}>
                <Route path="/recepcao" element={<RecepcaoDia />} />
                <Route path="/recepcao/dia" element={<RecepcaoDia />} />
                <Route path="/recepcao/tutores" element={<Tutores />} />
                <Route path="/recepcao/vacinas" element={<RecepcaoVacinas />} />
                <Route path="/recepcao/solicitacoes" element={<Solicitacoes />} />
                <Route path="/recepcao/financeiro" element={<RecepcaoFinanceiro />} />
                <Route
                  path="/recepcao/animais/:animalId/historico"
                  element={<RecepcaoHistorico />}
                />
              </Route>
            </Route>
            <Route
              path="/cliente/login"
              element={
                <ClienteAuthProvider>
                  <ClienteLogin />
                </ClienteAuthProvider>
              }
            />
            <Route
              element={
                <ClienteAuthProvider>
                  <RotaCliente />
                </ClienteAuthProvider>
              }
            >
              <Route element={<LayoutCliente />}>
                <Route path="/cliente" element={<PortalCliente />} />
                <Route path="/cliente/pets/:animalId" element={<ProntuarioPet />} />
              </Route>
            </Route>
            <Route element={<RotaProtegida />}>
              <Route path="/portal" element={<RedirecionarPortal />} />
              <Route element={<Layout />}>
                <Route index element={<Navigate to="/portal" replace />} />
                <Route
                  path="/portal/admin"
                  element={
                    <RotaPerfil perfil="ADMINISTRADOR">
                      <PortalAdmin />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <PortalVeterinario />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/agenda"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <Agenda />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/pacientes"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <Pacientes />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/prontuarios"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <Prontuarios />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/prontuarios/compartilhado/:codigo"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <ProntuarioAnimal compartilhado />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/animais/:animalId/prontuario"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <ProntuarioAnimal />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/horarios"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <HorariosVeterinario />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/semana"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <SemanaVeterinario />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/veterinario/pagamentos"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <PagamentosVeterinario />
                    </RotaPerfil>
                  }
                />
                <Route path="/agenda" element={<Agenda />} />
                <Route path="/tutores" element={<Tutores />} />
                <Route path="/animais" element={<Animais />} />
                <Route path="/animais/:animalId/prontuario" element={<ProntuarioAnimal />} />

                <Route path="/veterinarios" element={<Veterinarios />} />
                <Route
                  path="/solicitacoes"
                  element={
                    <RotaPapeis papeis={['ADMINISTRADOR', 'RECEPCIONISTA']}>
                      <Solicitacoes />
                    </RotaPapeis>
                  }
                />
                <Route
                  path="/financeiro"
                  element={
                    <RotaPapeis papeis={['ADMINISTRADOR', 'RECEPCIONISTA']}>
                      <Financeiro />
                    </RotaPapeis>
                  }
                />
                <Route
                  path="/relatorios"
                  element={
                    <RotaPapeis papeis={['ADMINISTRADOR', 'RECEPCIONISTA']}>
                      <Relatorios />
                    </RotaPapeis>
                  }
                />
                <Route
                  path="/notificacoes"
                  element={
                    <RotaPapeis papeis={['ADMINISTRADOR', 'RECEPCIONISTA']}>
                      <Notificacoes />
                    </RotaPapeis>
                  }
                />
                <Route
                  path="/alertas"
                  element={
                    <RotaPapeis papeis={['ADMINISTRADOR', 'RECEPCIONISTA']}>
                      <Alertas />
                    </RotaPapeis>
                  }
                />
                <Route
                  path="/configuracoes"
                  element={
                    <RotaPerfil perfil="ADMINISTRADOR">
                      <Configuracoes />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/auditoria"
                  element={
                    <RotaPerfil perfil="ADMINISTRADOR">
                      <AuditoriaPage />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/usuarios"
                  element={
                    <RotaPerfil perfil="ADMINISTRADOR">
                      <Usuarios />
                    </RotaPerfil>
                  }
                />
              </Route>
            </Route>
            <Route path="*" element={<NaoEncontrado />} />
            </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
