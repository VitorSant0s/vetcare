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
import { RecepcaoDia } from './pages/recepcao/Dia'
import { RecepcaoVacinas } from './pages/recepcao/Vacinas'
import { RecepcaoHistorico } from './pages/recepcao/Historico'
import { RecepcaoFinanceiro } from './pages/recepcao/Financeiro'
import { Login } from './pages/Login'
import { Agenda } from './pages/Agenda'
import { Tutores } from './pages/Tutores'
import { Animais } from './pages/Animais'
import { Usuarios } from './pages/Usuarios'
import { Veterinarios } from './pages/Veterinarios'
import { ProntuarioAnimal } from './pages/Prontuario'
import { Financeiro } from './pages/Financeiro'
import { Relatorios } from './pages/Relatorios'
import { Notificacoes } from './pages/Notificacoes'
import { ClienteAuthProvider } from './context/ClienteAuthContext'
import { RotaCliente } from './components/cliente/guards'
import { LayoutCliente } from './components/cliente/LayoutCliente'
import { ClienteLogin } from './pages/cliente/ClienteLogin'
import { PortalCliente } from './pages/cliente/PortalCliente'
import { ProntuarioPet } from './pages/cliente/ProntuarioPet'
import { Privacidade } from './pages/Privacidade'
import { NaoEncontrado } from './pages/NaoEncontrado'
import { Solicitacoes } from './pages/Solicitacoes'
import { Pacientes } from './pages/Pacientes'
import { Prontuarios } from './pages/Prontuarios'
import { AuditoriaPage } from './pages/Auditoria'
import { Alertas } from './pages/Alertas'
import { Configuracoes } from './pages/Configuracoes'
import { PortalAdmin } from './pages/portal/PortalAdmin'
import { PortalVeterinario } from './pages/portal/PortalVeterinario'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/recepcao/login" element={<LoginRecepcao />} />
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
                <Route path="/portal/cliente" element={<PortalCliente />} />
                <Route path="/portal/cliente/pets/:animalId" element={<ProntuarioPet />} />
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
                  path="/portal/veterinario"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <PortalVeterinario />
                    </RotaPerfil>
                  }
                />
                <Route path="/agenda" element={<Agenda />} />
                <Route path="/tutores" element={<Tutores />} />
                <Route path="/animais" element={<Animais />} />
                <Route path="/animais/:animalId/prontuario" element={<ProntuarioAnimal />} />
                <Route
                  path="/prontuarios/compartilhado/:codigo"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <ProntuarioAnimal compartilhado />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/pacientes"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <Pacientes />
                    </RotaPerfil>
                  }
                />
                <Route
                  path="/prontuarios"
                  element={
                    <RotaPerfil perfil="VETERINARIO">
                      <Prontuarios />
                    </RotaPerfil>
                  }
                />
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
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
