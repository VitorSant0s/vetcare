import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, PawPrint, Zap } from 'lucide-react'
import { useClienteAuth } from '../../context/ClienteAuthContext'
import { mensagemDeErro } from '../../lib/api'
import { formatarCpf } from '../../lib/format'
import { Botao, Campo, Entrada } from '../../components/ui'
import { LoginShell } from '../../components/LoginShell'

// Foto: Pexels, licença gratuita para uso comercial.
const FOTO =
  'https://images.pexels.com/photos/16664165/pexels-photo-16664165.jpeg?auto=compress&cs=tinysrgb&w=1400'

// Miniatura 24px desfocada (LQIP) para aparecer antes da foto real.
const PREVIA =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDABIMDRANCxIQDhAUExIVGywdGxgYGzYnKSAsQDlEQz85Pj1HUGZXR0thTT0+WXlaYWltcnNyRVV9hnxvhWZwcm7/2wBDARMUFBsXGzQdHTRuST5Jbm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm5ubm7/wAARCAAQABgDASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAAMEBf/EABwQAAEFAQEBAAAAAAAAAAAAAAEAAgMEERIhIv/EABYBAQEBAAAAAAAAAAAAAAAAAAQCA//EABoRAAMAAwEAAAAAAAAAAAAAAAABAhESIVH/2gAMAwEAAhEDEQA/AN6Y8R7qis3gYeQUuxeE1c8lZgfpwn1ZKvC2scY2q0us7niFRQcA/wCghHulsKhtSj//2Q=='

const schema = z.object({
  cpf: z.string().min(11, 'Informe o CPF'),
  senha: z.string().min(1, 'Informe a senha'),
})

type Formulario = z.infer<typeof schema>

export function ClienteLogin() {
  const { entrar } = useClienteAuth()
  const mostrarDemo = import.meta.env.VITE_DEMO_LOGINS !== 'false'
  const navigate = useNavigate()
  const [erro, setErro] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [aviso, setAviso] = useState('')
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Formulario>({ resolver: zodResolver(schema) })

  async function onSubmit(dados: Formulario) {
    setErro('')
    try {
      await entrar(dados.cpf.replace(/\D/g, ''), dados.senha)
      navigate('/portal/cliente', { replace: true })
    } catch (error) {
      setErro(mensagemDeErro(error))
    }
  }

  return (
    <LoginShell
      foto={FOTO}
      previa={PREVIA}
      credito="Foto: Pexels"
      chamada="O histórico do seu pet, sem precisar ligar para a clínica."
    >
      <div className="mb-7">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <PawPrint className="h-4 w-4" />
        </div>
        <h1 className="text-[26px] leading-none font-bold tracking-[-0.035em]">Portal do cliente</h1>
        <p className="mt-2 text-[13px] text-muted">
          Entre com o CPF do tutor e a senha fornecida pela clínica.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Campo label="CPF" erro={errors.cpf?.message} obrigatorio>
          <Entrada
            placeholder="000.000.000-00"
            inputMode="numeric"
            autoComplete="username"
            maxLength={14}
            {...register('cpf', {
              onChange: (e) => setValue('cpf', formatarCpf(e.target.value)),
            })}
          />
        </Campo>

        <Campo label="Senha" erro={errors.senha?.message} obrigatorio>
          <div className="relative">
            <Entrada
              type={mostrarSenha ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              className="pr-10"
              {...register('senha')}
            />
            <button
              type="button"
              onClick={() => setMostrarSenha((v) => !v)}
              aria-pressed={mostrarSenha}
              className="absolute top-1/2 right-1 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-muted hover:bg-board hover:text-ink"
              aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
            >
              {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Campo>

        {erro && (
          <div
            role="alert"
            className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
          >
            {erro}
          </div>
        )}

        <Botao type="submit" tamanho="grande" className="w-full" carregando={isSubmitting}>
          Entrar
        </Botao>
      </form>

      <p role="status" aria-live="polite" className="sr-only">
        {aviso}
      </p>

      {mostrarDemo && (
        <div className="mt-6 rounded-xl border border-hair bg-board p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Zap className="h-3.5 w-3.5 text-atencao" aria-hidden="true" />
            Acesso de demonstração
          </p>
          <button
            type="button"
            onClick={() => {
              setValue('cpf', '529.982.247-25', { shouldValidate: true })
              setValue('senha', 'Cliente@2026', { shouldValidate: true })
              setAviso('Credenciais de Maria Oliveira preenchidas.')
            }}
            className="flex min-h-9 w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white"
          >
            <span className="sr-only">Preencher com a conta de </span>
            <span className="text-[12px] font-medium">Maria Oliveira</span>{' '}
            <span className="text-[11px] text-muted">CPF 529.982.247-25</span>
          </button>
          <p className="mt-2 px-2 text-[10.5px] text-muted">
            Clique para preencher. Uso apenas em demonstração.
          </p>
        </div>
      )}

      <div className="mt-6 space-y-1.5 text-center text-[11.5px] text-muted">
        <p>
          É da equipe da clínica?{' '}
          <a href="/login" className="font-medium text-brand-700 underline underline-offset-2">
            Acessar o sistema
          </a>
        </p>
        <p>
          <a href="/privacidade" className="underline underline-offset-2">
            Política de Privacidade e LGPD
          </a>
        </p>
      </div>
    </LoginShell>
  )
}
