import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, Pill, Syringe } from 'lucide-react'
import { useToast } from '../../components/Toast'
import { clienteApi, mensagemDeErro } from '../../lib/api'
import { formatarData, formatarDataHora, idade, statusProximaDose } from '../../lib/format'
import type { Prontuario } from '../../types'
import { Badge, Carregando, Cartao } from '../../components/ui'

type Aba = 'atendimentos' | 'vacinas' | 'consultas'

const SITUACAO_CONSULTA = {
  AGENDADA: { nome: 'Agendada', tom: 'azul' as const },
  REALIZADA: { nome: 'Realizada', tom: 'verde' as const },
  CANCELADA: { nome: 'Cancelada', tom: 'vermelho' as const },
}

export function ProntuarioPet() {
  const { animalId } = useParams()
  const { mostrar } = useToast()
  const [dados, setDados] = useState<Prontuario | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState<Aba>('atendimentos')

  useEffect(() => {
    clienteApi
      .prontuarioPet(Number(animalId))
      .then(({ data }) => setDados(data))
      .catch((error) => mostrar(mensagemDeErro(error), 'erro'))
      .finally(() => setCarregando(false))
  }, [animalId, mostrar])

  /** Aviso da carteira: a dose mais urgente entre as que têm próxima dose. */
  const aviso = useMemo(() => {
    if (!dados) return null
    const comDose = dados.vacinacoes
      .filter((v) => v.proximaDose)
      .map((v) => ({ vacina: v, status: statusProximaDose(v.proximaDose) }))
    return (
      comDose.find((item) => item.status.tom === 'vermelho') ??
      comDose.find((item) => item.status.tom === 'ambar') ??
      null
    )
  }, [dados])

  if (carregando) {
    return <Carregando texto="Carregando prontuário..." />
  }

  if (!dados) {
    return (
      <Cartao>
        <div className="px-6 py-12 text-center">
          <p className="font-medium text-slate-700">Prontuário não encontrado</p>
          <Link
            to="/portal/cliente?aba=pets"
            className="mt-3 inline-block text-sm font-medium text-brand-700 underline underline-offset-2"
          >
            Voltar para meus pets
          </Link>
        </div>
      </Cartao>
    )
  }

  return (
    <div className="space-y-4">
      <Link
        to="/portal/cliente?aba=pets"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-slate-500 hover:text-brand-700"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Meus pets
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{dados.animal.nome}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {[dados.animal.especie, dados.animal.raca].filter(Boolean).join(' · ')} ·{' '}
            {idade(dados.animal.dataNascimento)}
          </p>
        </div>
        <p className="text-xs text-slate-500">Tutor(a): {dados.tutor.nome}</p>
      </div>

      {aviso && (
        <div
          className={[
            'flex items-start gap-2.5 rounded-xl border-l-[3px] px-4 py-3 text-sm',
            aviso.status.tom === 'vermelho'
              ? 'border-alerta bg-[#f8ecea] text-[#8e4a3f]'
              : 'border-atencao bg-[#faf1e2] text-[#6b4a05]',
          ].join(' ')}
        >
          <Syringe className="mt-0.5 h-4 w-4 flex-none" aria-hidden="true" />
          <div>
            <p className="font-medium">
              {aviso.status.tom === 'vermelho' ? 'Vacina atrasada' : 'Próxima dose'}
            </p>
            <p className="mt-0.5 text-[12.5px]">
              {aviso.vacina.tipoVacina}: {aviso.status.texto}
              {aviso.vacina.proximaDose && ` (${formatarData(aviso.vacina.proximaDose)})`}.
              {aviso.status.tom === 'vermelho' && ' Fale com a clínica para reagendar.'}
            </p>
          </div>
        </div>
      )}

      <Cartao>
        <div className="flex gap-1 border-b border-hair-soft px-3 pt-2.5">
          {(
            [
              ['atendimentos', `Atendimentos (${dados.atendimentos.length})`],
              ['vacinas', `Vacinas (${dados.vacinacoes.length})`],
              ['consultas', `Consultas (${dados.consultas.length})`],
            ] as const
          ).map(([chave, rotulo]) => (
            <button
              key={chave}
              type="button"
              onClick={() => setAba(chave)}
              aria-pressed={aba === chave}
              className={[
                'rounded-t-lg px-3.5 py-2 text-[13px] font-medium transition-colors',
                aba === chave
                  ? 'border-b-2 border-brand-600 text-brand-700'
                  : 'text-muted hover:text-ink',
              ].join(' ')}
            >
              {rotulo}
            </button>
          ))}
        </div>

        {aba === 'atendimentos' && (
          <div className="p-4">
            {dados.atendimentos.length === 0 ? (
              <p className="px-2 py-8 text-center text-[13px] text-muted">
                Nenhum atendimento registrado ainda.
              </p>
            ) : (
              <div className="space-y-4">
                {dados.atendimentos.map((atendimento) => (
                  <article key={atendimento.id} className="rounded-xl border border-hair p-4">
                    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hair-soft pb-3">
                      <p className="flex items-center gap-2 text-[13px] font-semibold">
                        <FileText className="h-4 w-4 text-brand-600" aria-hidden="true" />
                        {formatarDataHora(atendimento.dataHora)}
                      </p>
                      <span className="text-[12px] text-muted">{atendimento.veterinarioNome}</span>
                    </header>

                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {[
                        ['Diagnóstico', atendimento.diagnostico],
                        ['Anamnese', atendimento.anamnese],
                        ['Procedimentos', atendimento.procedimentos],
                        ['Observações', atendimento.observacoes],
                      ]
                        .filter(([, valor]) => Boolean(valor))
                        .map(([rotulo, valor]) => (
                          <div key={rotulo} className="min-w-0">
                            <dt className="text-[11px] text-muted">{rotulo}</dt>
                            <dd className="mt-0.5 text-[13px] whitespace-pre-wrap">{valor}</dd>
                          </div>
                        ))}
                    </dl>

                    {atendimento.prescricoes.length > 0 && (
                      <div className="mt-4 border-t border-hair-soft pt-3">
                        <p className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold">
                          <Pill className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                          Receita
                        </p>
                        <ul className="divide-y divide-hair-soft">
                          {atendimento.prescricoes.map((prescricao) => (
                            <li key={prescricao.id} className="py-2">
                              <p className="text-[13px] font-medium">{prescricao.medicamento}</p>
                              <p className="text-[11.5px] text-muted">
                                {[
                                  prescricao.dosagem,
                                  prescricao.frequencia,
                                  prescricao.duracao,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                              {prescricao.orientacoes && (
                                <p className="mt-0.5 text-[11.5px] text-ink/70">
                                  {prescricao.orientacoes}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {aba === 'vacinas' && (
          <div className="p-4">
            {dados.vacinacoes.length === 0 ? (
              <p className="px-2 py-8 text-center text-[13px] text-muted">
                Nenhuma vacina registrada.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr>
                      {['Vacina', 'Lote', 'Aplicação', 'Próxima dose', 'Situação'].map((rotulo) => (
                        <th
                          key={rotulo}
                          className="border-b border-hair px-2 py-2 text-left text-[10.5px] font-medium whitespace-nowrap text-muted"
                        >
                          {rotulo}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {dados.vacinacoes.map((vacina) => {
                      const status = statusProximaDose(vacina.proximaDose)
                      return (
                        <tr key={vacina.id}>
                          <td className="border-b border-hair-soft px-2 py-2 font-medium">
                            {vacina.tipoVacina}
                          </td>
                          <td className="border-b border-hair-soft px-2 py-2 text-muted">
                            {vacina.lote || '—'}
                          </td>
                          <td className="border-b border-hair-soft px-2 py-2 tabular">
                            {formatarData(vacina.dataAplicacao)}
                          </td>
                          <td className="border-b border-hair-soft px-2 py-2 tabular">
                            {vacina.proximaDose ? formatarData(vacina.proximaDose) : '—'}
                          </td>
                          <td className="border-b border-hair-soft px-2 py-2">
                            <Badge
                              tom={
                                status.tom === 'vermelho'
                                  ? 'vermelho'
                                  : status.tom === 'ambar'
                                    ? 'ambar'
                                    : status.tom === 'verde'
                                      ? 'verde'
                                      : 'neutro'
                              }
                            >
                              {status.texto}
                            </Badge>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {aba === 'consultas' && (
          <ul className="divide-y divide-hair-soft">
            {dados.consultas.length === 0 ? (
              <li className="px-4 py-8 text-center text-[13px] text-muted">
                Nenhuma consulta registrada.
              </li>
            ) : (
              dados.consultas.map((consulta) => {
                const situacao = SITUACAO_CONSULTA[consulta.status]
                return (
                  <li key={consulta.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="w-[132px] flex-none text-[12.5px] font-medium tabular">
                      {formatarDataHora(consulta.dataHora)}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted">
                      {consulta.veterinarioNome}
                    </span>
                    <Badge tom={situacao.tom}>{situacao.nome}</Badge>
                  </li>
                )
              })
            )}
          </ul>
        )}
      </Cartao>

      <p className="text-[11px] text-slate-500">
        Prontuário somente leitura. Para corrigir algo, fale com a clínica.
      </p>
    </div>
  )
}
