import { createContext, useContext, useEffect, useId, useRef } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { clsx } from 'clsx'
import { AlertTriangle, Loader2, Search, X } from 'lucide-react'

type Variante = 'primario' | 'secundario' | 'contorno' | 'perigo' | 'fantasma'

const variantes: Record<Variante, string> = {
  primario: 'bg-brand-600 text-white shadow-[0_1px_2px_rgba(38,48,44,0.12)] hover:bg-brand-700',
  secundario: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
  contorno: 'border border-hair bg-white text-ink hover:bg-board',
  perigo: 'bg-alerta text-white shadow-[0_1px_2px_rgba(38,48,44,0.12)] hover:bg-[#8e4a3f]',
  fantasma: 'text-muted hover:bg-board hover:text-ink',
}

const tamanhos = {
  pequeno: 'h-7 px-2 text-[11px]',
  padrao: 'h-9 px-3.5 text-[13px]',
  grande: 'h-11 px-4 text-[14px]',
}

interface BotaoProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante
  carregando?: boolean
  tamanho?: keyof typeof tamanhos
  children: ReactNode
}

export function Botao({
  variante = 'primario',
  carregando = false,
  tamanho = 'padrao',
  className,
  children,
  disabled,
  ...props
}: BotaoProps) {
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors',
        tamanhos[tamanho],
        'disabled:cursor-not-allowed disabled:opacity-45',
        variantes[variante],
        className,
      )}
      disabled={disabled || carregando}
      {...props}
    >
      {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  )
}

interface CampoProps {
  label: string
  erro?: string
  obrigatorio?: boolean
  children: ReactNode
  className?: string
}

interface CampoContexto {
  id: string
  errorId: string
  erro?: string
  obrigatorio?: boolean
}

const CampoContext = createContext<CampoContexto | null>(null)

export function Campo({ label, erro, obrigatorio, children, className }: CampoProps) {
  const id = useId()
  const errorId = `${id}-erro`
  return (
    <CampoContext.Provider value={{ id, errorId, erro, obrigatorio }}>
      <label htmlFor={id} className={clsx('block', className)}>
        <span className="mb-1.5 block text-[12px] font-medium text-muted">
          {label}
          {obrigatorio && (
            <>
              <span className="text-red-500" aria-hidden="true"> *</span>
              <span className="sr-only"> (obrigatório)</span>
            </>
          )}
        </span>
        {children}
        {erro && (
          <span id={errorId} role="alert" className="mt-1 block text-xs text-red-600">
            {erro}
          </span>
        )}
      </label>
    </CampoContext.Provider>
  )
}

const estiloInput =
  'h-9 w-full rounded-lg border border-hair bg-white px-3 text-[13px] text-ink tabular placeholder:text-[#76817c] transition-colors focus:border-brand-500 focus:outline-none focus:ring-0 disabled:bg-board disabled:text-muted'

function atributosDoCampo(campo: CampoContexto | null, id?: string) {
  if (!campo) return {}
  return {
    id: id ?? campo.id,
    'aria-invalid': campo.erro ? true : undefined,
    'aria-describedby': campo.erro ? campo.errorId : undefined,
    'aria-required': campo.obrigatorio || undefined,
  }
}

export function Entrada(props: InputHTMLAttributes<HTMLInputElement>) {
  const campo = useContext(CampoContext)
  return <input {...atributosDoCampo(campo, props.id)} {...props} className={clsx(estiloInput, props.className)} />
}

export function AreaTexto(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const campo = useContext(CampoContext)
  return (
    <textarea
      {...atributosDoCampo(campo, props.id)}
      {...props}
      className={clsx(estiloInput, 'min-h-24 resize-y', props.className)}
    />
  )
}

export function Selecao(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const campo = useContext(CampoContext)
  return (
    <select
      {...atributosDoCampo(campo, props.id)}
      {...props}
      className={clsx(estiloInput, 'pr-8', props.className)}
    />
  )
}

export function Busca({
  valor,
  onChange,
  placeholder = 'Buscar...',
}: {
  valor: string
  onChange: (valor: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      <input
        value={valor}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={clsx(estiloInput, 'pl-9')}
      />
    </div>
  )
}

export function Badge({
  children,
  tom = 'neutro',
}: {
  children: ReactNode
  tom?: 'verde' | 'azul' | 'ambar' | 'vermelho' | 'neutro'
}) {
  const tons = {
    verde: 'bg-brand-50 text-brand-700',
    azul: 'bg-[#eef2f8] text-[#33587f]',
    ambar: 'bg-[#faf1e2] text-[#7d5a17]',
    vermelho: 'bg-[#f8ecea] text-[#8e4a3f]',
    neutro: 'bg-board text-muted',
  }
  const marcas = {
    verde: 'rounded-full bg-brand-500',
    azul: 'rounded-full bg-info',
    ambar: 'rounded-full bg-atencao',
    vermelho: 'rounded-full bg-alerta',
    neutro: 'rounded-full bg-[#9aa49f]',
  }
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        tons[tom],
      )}
    >
      <i className={clsx('h-[6px] w-[6px] shrink-0', marcas[tom])} aria-hidden="true" />
      {children}
    </span>
  )
}

export function Cartao({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={clsx(
        'rounded-xl border border-hair bg-white shadow-[0_1px_2px_rgba(38,48,44,0.04)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

export function CabecalhoPagina({
  titulo,
  descricao,
  acao,
}: {
  titulo: string
  descricao?: string
  acao?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-[26px] leading-tight font-bold tracking-[-0.03em]">{titulo}</h1>
        {descricao && <p className="mt-1 text-[12.5px] text-muted">{descricao}</p>}
      </div>
      {acao}
    </div>
  )
}

export function Vazio({
  titulo,
  descricao,
  acao,
}: {
  titulo: string
  descricao: string
  acao?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Search className="h-4 w-4" />
      </div>
      <p className="text-[15px] font-semibold">{titulo}</p>
      <p className="max-w-sm text-[12.5px] text-muted">{descricao}</p>
      {acao && <div className="mt-3">{acao}</div>}
    </div>
  )
}

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 py-12 text-[12.5px] text-muted">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {texto}
    </div>
  )
}

export function Modal({
  aberto,
  onFechar,
  titulo,
  descricao,
  children,
  largura = 'max-w-lg',
}: {
  aberto: boolean
  onFechar: () => void
  titulo: string
  descricao?: string
  children: ReactNode
  largura?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const tituloId = useId()
  const descricaoId = useId()
  const fecharRef = useRef(onFechar)

  useEffect(() => {
    fecharRef.current = onFechar
  }, [onFechar])

  useEffect(() => {
    if (!aberto) return
    const anterior = document.activeElement as HTMLElement | null
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focaveis = () =>
      Array.from(
        ref.current?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((elemento) => elemento.offsetParent !== null)

    window.setTimeout(() => focaveis()[0]?.focus(), 0)

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        fecharRef.current()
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
      document.body.style.overflow = overflowAnterior
      anterior?.focus()
    }
  }, [aberto])

  if (!aberto) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/25 p-0 sm:items-center sm:p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descricao ? descricaoId : undefined}
        className={clsx(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-hair bg-white shadow-[0_24px_60px_-30px_rgba(38,48,44,0.35)] sm:rounded-2xl',
          largura,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-hair px-5 py-4">
          <div>
            <h2 id={tituloId} className="text-[18px] font-semibold tracking-[-0.02em]">{titulo}</h2>
            {descricao && <p id={descricaoId} className="mt-0.5 text-[12px] text-muted">{descricao}</p>}
          </div>
          <button
            type="button"
            onClick={onFechar}
            className="-mt-0.5 grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-board hover:text-ink"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function Confirmacao({
  aberto,
  titulo,
  mensagem,
  onConfirmar,
  onCancelar,
  carregando,
  rotuloConfirmar = 'Confirmar exclusão',
}: {
  aberto: boolean
  titulo: string
  mensagem: string
  onConfirmar: () => void
  onCancelar: () => void
  carregando?: boolean
  rotuloConfirmar?: string
}) {
  return (
    <Modal aberto={aberto} onFechar={onCancelar} titulo={titulo} largura="max-w-md">
      <div className="flex gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f8ecea]">
          <AlertTriangle className="h-4 w-4 text-alerta" />
        </div>
        <p className="text-[13px] text-muted">{mensagem}</p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Botao variante="contorno" onClick={onCancelar} disabled={carregando}>
          Cancelar
        </Botao>
        <Botao variante="perigo" onClick={onConfirmar} carregando={carregando}>
          {rotuloConfirmar}
        </Botao>
      </div>
    </Modal>
  )
}

export function Paginacao({
  pagina,
  totalPaginas,
  totalElementos,
  onAnterior,
  onProxima,
}: {
  pagina: number
  totalPaginas: number
  totalElementos: number
  onAnterior: () => void
  onProxima: () => void
}) {
  return (
    <div className="flex flex-col gap-2 border-t border-hair-soft px-4 py-3 text-[12.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
      <span>
        {totalElementos} {totalElementos === 1 ? 'registro' : 'registros'}
      </span>
      <div className="flex items-center gap-2">
        <Botao
          variante="contorno"
          className="px-3 py-1"
          onClick={onAnterior}
          disabled={pagina <= 0}
        >
          Anterior
        </Botao>
        <span className="px-1">
          {totalPaginas === 0 ? 0 : pagina + 1} de {totalPaginas}
        </span>
        <Botao
          variante="contorno"
          className="px-3 py-1"
          onClick={onProxima}
          disabled={pagina + 1 >= totalPaginas}
        >
          Próxima
        </Botao>
      </div>
    </div>
  )
}
