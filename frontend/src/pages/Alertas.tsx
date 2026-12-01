import { useCallback, useEffect, useState } from 'react'
import { CheckCheck, RefreshCw, Siren } from 'lucide-react'
import { useToast } from '../components/Toast'
import { alertasApi, mensagemDeErro } from '../lib/api'
import { formatarDataHora } from '../lib/format'
import type { Alerta, EtapaTriagem } from '../types'
import { Badge, Botao, CabecalhoPagina, Carregando, Cartao, Vazio } from '../components/ui'

const ETAPA: Record<EtapaTriagem, { nome: string; tom: 'ambar' | 'azul' | 'neutro' }> = {
  CHEGOU: { nome: 'Na recepção', tom: 'ambar' },
  AGUARDANDO: { nome: 'Aguardando', tom: 'ambar' },
  ATENDENDO: { nome: 'Atendendo', tom: 'azul' },
  PRONTO: { nome: 'Pronto', tom: 'neutro' },
}

export function Alertas() {
  const { mostrar } = useToast()
  const [alertas, setAlertas] = useState<Alerta[]>([])
  const [carregando, setCarregando] = useState(true)
  const [processando, setProcessando] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const { data } = await alertasApi.listar()
      setAlertas(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [mostrar])

  useEffect(() => {
    carregar()
    const timer = window.setInterval(carregar, 30000)
    return () => window.clearInterval(timer)
  }, [carregar])

  async function marcarLido(id: number) {
    try {
      await alertasApi.ler(id)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    }
  }

  async function marcarTodos() {
    setProcessando(true)
    try {
      const { data } = await alertasApi.lerTodos()
      mostrar(`${data.lidos} ${data.lidos === 1 ? 'alerta marcado' : 'alertas marcados'} como lidos.`)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setProcessando(false)
    }
  }

  const naoLidos = alertas.filter((a) => !a.lido).length

  return (
    <>
      <CabecalhoPagina
        titulo="Alertas da recepção"
        descricao="Avisos gerados quando um animal passa do tempo limite na recepção ou na espera."
        acao={
          <div className="flex flex-wrap gap-2">
            <Botao variante="contorno" onClick={carregar}>
              <RefreshCw className="h-4 w-4" /> Atualizar
            </Botao>
            <Botao onClick={marcarTodos} carregando={processando} disabled={naoLidos === 0}>
              <CheckCheck className="h-4 w-4" /> Marcar todos como lidos
            </Botao>
          </div>
        }
      />

      {naoLidos > 0 && (
        <div className="mb-4 flex items-center gap-2.5 rounded-lg border-l-[3px] border-atencao bg-[#faf1e2] px-3 py-2 text-[12.5px] text-[#6b4a05]">
          <Siren className="h-4 w-4 flex-none" aria-hidden="true" />
          <span>
            <strong className="font-semibold">{naoLidos}</strong>{' '}
            {naoLidos === 1 ? 'alerta não lido' : 'alertas não lidos'} aguardando a equipe.
          </span>
        </div>
      )}

      <Cartao>
        {carregando ? (
          <Carregando />
        ) : alertas.length === 0 ? (
          <Vazio
            titulo="Nenhum alerta"
            descricao="Nada passou do tempo limite. A varredura roda a cada minuto."
          />
        ) : (
          <ul className="divide-y divide-hair-soft">
            {alertas.map((alerta) => {
              const etapa = ETAPA[alerta.etapa]
              return (
                <li
                  key={alerta.id}
                  className={[
                    'flex flex-col gap-2 px-4 py-3 transition-colors sm:flex-row sm:items-center',
                    alerta.lido ? '' : 'border-l-[3px] border-atencao bg-[#fdf8ee]',
                  ].join(' ')}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-medium">{alerta.animalNome}</p>
                      <Badge tom={etapa.tom}>{etapa.nome}</Badge>
                      <span className="text-[11.5px] text-muted">{alerta.tutorNome}</span>
                      {alerta.lido && <span className="text-[11px] text-muted">lido</span>}
                    </div>
                    <p className="mt-1 text-[13px] text-ink/80">{alerta.mensagem}</p>
                    <p className="mt-1 text-[11px] text-muted">
                      {formatarDataHora(alerta.criadoEm)}
                    </p>
                  </div>

                  {!alerta.lido && (
                    <button
                      type="button"
                      onClick={() => marcarLido(alerta.id)}
                      className="flex-none self-start rounded-full px-3 py-1.5 text-[12px] font-medium text-brand-700 transition-colors hover:bg-brand-50 sm:self-center"
                    >
                      Marcar como lido
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Cartao>
    </>
  )
}
