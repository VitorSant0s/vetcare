import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import axios from 'axios'
import { api, authApi } from '../lib/api'
import type { Perfil, Usuario } from '../types'

const TOKEN_KEY = 'vetcare.token'

interface AuthContexto {
  usuario: Usuario | null
  carregando: boolean
  entrar: (email: string, senha: string, perfilEsperado?: Perfil) => Promise<Usuario>
  sair: () => void
}

const Contexto = createContext<AuthContexto | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setCarregando(false)
      return
    }
    authApi
      .me()
      .then(({ data }) => setUsuario(data))
      .catch((error) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          localStorage.removeItem(TOKEN_KEY)
        }
      })
      .finally(() => setCarregando(false))
  }, [])

  const entrar = useCallback(async (email: string, senha: string, perfilEsperado?: Perfil) => {
    const { data } = await authApi.login(email, senha, perfilEsperado)
    if (perfilEsperado && data.usuario.perfil !== perfilEsperado) {
      throw new Error('Seu perfil não pode entrar por esta tela.')
    }
    localStorage.setItem(TOKEN_KEY, data.token)
    setUsuario(data.usuario)
    return data.usuario
  }, [])

  const sair = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined)
    localStorage.removeItem(TOKEN_KEY)
    setUsuario(null)
    window.location.assign(
      window.location.pathname.startsWith('/recepcao') ? '/recepcao/login' : '/login',
    )
  }, [])

  const valor = useMemo(() => ({ usuario, carregando, entrar, sair }), [usuario, carregando, entrar, sair])

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useAuth(): AuthContexto {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useAuth deve ser usado dentro de AuthProvider')
  return contexto
}
