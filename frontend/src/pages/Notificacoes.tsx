import { useCallback, useEffect, useMemo, useState } from 'react'
import { BellRing, Mail, RefreshCw, Send } from 'lucide-react'
import { useToast } from '../components/Toast'
import { mensagemDeErro, notificacoesApi } from '../lib/api'
import { formatarDataHora } from '../lib/format'
import type { Notificacao, PreviaNotificacao } from '../types'
import {
  Badge,
  Botao,
  CabecalhoPagina,
  Carregando,
  Cartao,
  Modal,
  Vazio,
} from '../components/ui'

export function Notificacoes() {
  const { mostrar } = useToast()
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([])
  const [carregando, setCarregando] = useState(true)
  const [processando, setProcessando] = useState(false)
  const [previa, setPrevia] = useState<PreviaNotificacao | null>(null)
  const [modalPrevia, setModalPrevia] = useState(false)
  const [carregandoPrevia, setCarregandoPrevia] = useState(false)
  const [erroPrevia, setErroPrevia] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const { data } = await notificacoesApi.listar()
      setNotificacoes(data)
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setCarregando(false)
    }
  }, [mostrar])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function abrirPrevia() {
    setErroPrevia('')
    setPrevia(null)
    setModalPrevia(true)
    setCarregandoPrevia(true)
    try {
      const { data } = await notificacoesApi.previa()
      setPrevia(data)
    } catch (error) {
      setErroPrevia(mensagemDeErro(error))
    } finally {
      setCarregandoPrevia(false)
    }
  }

  async function confirmarEnvio() {
    setProcessando(true)
    try {
      const { data } = await notificacoesApi.processar()
      mostrar(
        `${data.geradas} ${data.geradas === 1 ? 'aviso gerado' : 'avisos gerados'} e ` +
          `${data.enviadas} ${data.enviadas === 1 ? 'e-mail enviado' : 'e-mails enviados'}.`,
      )
      setModalPrevia(false)
      await carregar()
    } catch (error) {
      mostrar(mensagemDeErro(error), 'erro')
    } finally {
      setProcessando(false)
    }
  }

  const lotes = useMemo(() => {
    const mapa = new Map<string, number>()
    for (const notificacao of notificacoes) {
      if (notificacao.lote) mapa.set(notificacao.lote, (mapa.get(notificacao.lote) ?? 0) + 1)
    }
    return mapa
  }, [notificacoes])

  const enviadas = notificacoes.filter((n) => n.status === 'ENVIADA').length
  const pendentes = notificacoes.filter((n) => n.status === 'PENDENTE').length

  return (
    <>
      <CabecalhoPagina
        titulo="Notificações"
        descricao="Avisos ao tutor sobre consultas agendadas e próximas doses de vacina."
        acao={
          <Botao onClick={abrirPrevia}>
            <Send className="h-4 w-4" /> Gerar e enviar avisos
          </Botao>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Cartao className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Enviadas</p>
            <p className="text-xl font-semibold text-slate-900">{enviadas}</p>
          </div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
            <RefreshCw className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Pendentes</p>
            <p className="text-xl font-semibold text-slate-900">{pendentes}</p>
          </div>
        </Cartao>
        <Cartao className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500">Total</p>
            <p className="text-xl font-semibold text-slate-900">{notificacoes.length}</p>
          </div>
        </Cartao>
      </div>

      <Cartao>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-800">Caixa de saída</h2>
          <span className="text-xs text-slate-500">Canal: e-mail</span>
        </div>
        {carregando ? (
          <Carregando />
        ) : notificacoes.length === 0 ? (
          <Vazio
            titulo="Nenhum aviso gerado"
            descricao="Clique em “Gerar e enviar avisos” para processar consultas das próximas 24h e vacinas dos próximos 7 dias."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {notificacoes.map((notificacao) => (
              <li key={notificacao.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-slate-800">{notificacao.tutorNome}</p>
                    <Badge tom={notificacao.tipo === 'CONSULTA' ? 'azul' : 'verde'}>
                      {notificacao.tipo}
                    </Badge>
                    <span className="text-xs text-slate-500">{notificacao.destinatario}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{notificacao.mensagem}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span>
                      Criada em {formatarDataHora(notificacao.criadoEm)}
                      {notificacao.enviadoEm &&
                        ` · enviada em ${formatarDataHora(notificacao.enviadoEm)}`}
                    </span>
                    {notificacao.lote && (lotes.get(notificacao.lote) ?? 0) > 1 && (
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-medium text-brand-700">
                        no mesmo aviso
                      </span>
                    )}
                  </p>
                </div>
                <Badge
                  tom={
                    notificacao.status === 'ENVIADA'
                      ? 'verde'
                      : notificacao.status === 'FALHA'
                        ? 'vermelho'
                        : 'ambar'
                  }
                >
                  {notificacao.status}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Modal
        aberto={modalPrevia}
        onFechar={() => setModalPrevia(false)}
        titulo="Prévia do envio"
        descricao={
          previa
            ? `${previa.totalEnvios} ${previa.totalEnvios === 1 ? 'e-mail' : 'e-mails'}, ` +
              `${previa.totalNovos} ${previa.totalNovos === 1 ? 'aviso novo' : 'avisos novos'} e ` +
              `${previa.totalNaFila} na fila. Um e-mail por tutor, com todos os eventos dele.`
            : 'Montando a prévia...'
        }
        largura="max-w-2xl"
      >
        {carregandoPrevia ? (
          <Carregando texto="Montando a prévia..." />
        ) : erroPrevia ? (
          <p className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]">
            {erroPrevia}
          </p>
        ) : !previa || previa.grupos.length === 0 ? (
          <div className="rounded-lg border border-hair bg-board px-4 py-8 text-center">
            <p className="text-[14px] font-medium">Nada para enviar agora</p>
            <p className="mt-1 text-[12.5px] text-muted">
              Nenhuma consulta nas próximas 24 horas nem vacina nos próximos 7 dias.
            </p>
          </div>
        ) : (
          <>
            <div className="max-h-[56vh] space-y-3 overflow-y-auto pr-1">
              {previa.grupos.map((grupo) => (
                <article key={grupo.tutorId} className="overflow-hidden rounded-lg border border-hair">
                  <header className="flex flex-wrap items-center gap-2 border-b border-hair-soft bg-board/60 px-3.5 py-2.5">
                    <p className="text-[13px] font-semibold">{grupo.tutorNome}</p>
                    <span className="text-[11.5px] text-muted">{grupo.destinatario}</span>
                    <span className="ml-auto flex gap-1.5">
                      {grupo.novos > 0 && (
                        <Badge tom="verde">
                          {grupo.novos} {grupo.novos === 1 ? 'novo' : 'novos'}
                        </Badge>
                      )}
                      {grupo.naFila > 0 && (
                        <Badge tom="neutro">
                          {grupo.naFila} na fila
                        </Badge>
                      )}
                    </span>
                  </header>
                  <p className="px-3.5 pt-2 text-[10.5px] text-muted">
                    Assunto: {grupo.assunto}
                  </p>
                  <pre className="m-0 px-3.5 pt-1 pb-3.5 font-sans text-[12.5px] leading-relaxed whitespace-pre-wrap text-ink/85">
                    {grupo.corpo}
                  </pre>
                </article>
              ))}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Botao variante="contorno" onClick={() => setModalPrevia(false)}>
                Cancelar
              </Botao>
              <Botao onClick={confirmarEnvio} carregando={processando}>
                Gerar e enviar {previa.totalEnvios}{' '}
                {previa.totalEnvios === 1 ? 'e-mail' : 'e-mails'}
              </Botao>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}
