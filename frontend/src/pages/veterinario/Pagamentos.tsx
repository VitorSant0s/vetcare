import { useCallback, useEffect, useState } from 'react'
import { CreditCard, QrCode } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { mensagemDeErro, veterinariosApi } from '../../lib/api'
import { useToast } from '../../components/Toast'
import { Botao, Campo, Carregando, Cartao, Entrada } from '../../components/ui'
import type { FormaPagamento } from '../../types'

const FORMAS: { valor: FormaPagamento; rotulo: string; descricao: string }[] = [
  { valor: 'PIX', rotulo: 'Pix', descricao: 'Gera QR Code no caixa da recepção.' },
  { valor: 'DINHEIRO', rotulo: 'Dinheiro', descricao: 'Recebimento em espécie.' },
  { valor: 'CARTAO_CREDITO', rotulo: 'Cartão de crédito', descricao: 'Crédito na maquininha.' },
  { valor: 'CARTAO_DEBITO', rotulo: 'Cartão de débito', descricao: 'Débito na maquininha.' },
  { valor: 'CONVENIO', rotulo: 'Convênio', descricao: 'Cobrança por convênio.' },
]

const PADRAO: FormaPagamento[] = ['DINHEIRO', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'CONVENIO']

export function PagamentosVeterinario() {
  const { usuario } = useAuth()
  const { mostrar } = useToast()
  const [metodos, setMetodos] = useState<FormaPagamento[]>(PADRAO)
  const [pixChave, setPixChave] = useState('')
  const [pixNome, setPixNome] = useState('')
  const [pixCidade, setPixCidade] = useState('Salvador')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    if (!usuario) return
    setCarregando(true)
    setErro('')
    try {
      const { data } = await veterinariosApi.configuracaoPagamento(usuario.id)
      setMetodos(
        data.configurado
          ? data.metodos
          : data.metodos.filter((metodo) => metodo !== 'PIX'),
      )
      setPixChave(data.pixChave ?? '')
      setPixNome(data.pixNome ?? usuario.nome)
      setPixCidade(data.pixCidade ?? 'Salvador')
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setCarregando(false)
    }
  }, [usuario])

  useEffect(() => {
    void carregar()
  }, [carregar])

  function alternar(metodo: FormaPagamento) {
    setErro('')
    setMetodos((atuais) =>
      atuais.includes(metodo)
        ? atuais.filter((atual) => atual !== metodo)
        : [...atuais, metodo],
    )
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    if (!usuario) return
    if (metodos.length === 0) {
      setErro('Selecione ao menos uma forma de pagamento.')
      return
    }
    if (metodos.includes('PIX') && !pixChave.trim()) {
      setErro('Informe a chave PIX para aceitar Pix.')
      return
    }
    setSalvando(true)
    setErro('')
    try {
      const { data } = await veterinariosApi.salvarConfiguracaoPagamento(usuario.id, {
        metodos,
        pixChave: pixChave.trim() || null,
        pixNome: pixNome.trim() || null,
        pixCidade: pixCidade.trim() || null,
      })
      setMetodos(data.metodos)
      setPixChave(data.pixChave ?? '')
      setPixNome(data.pixNome ?? '')
      setPixCidade(data.pixCidade ?? '')
      mostrar('Formas de pagamento atualizadas.', 'sucesso')
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setSalvando(false)
    }
  }

  if (!usuario) return null
  if (carregando) return <Cartao><Carregando texto="Carregando formas de pagamento..." /></Cartao>

  const pixSelecionado = metodos.includes('PIX')

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-hair bg-white px-5 py-5">
        <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-brand-700 uppercase">
          <CreditCard className="h-4 w-4" /> Recebimentos
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">Formas de pagamento</h1>
        <p className="mt-1 text-sm text-muted">
          Escolha como você aceita receber. Se liberar Pix, a recepção poderá exibir o QR Code
          com a sua chave no caixa.
        </p>
      </section>

      <Cartao className="p-4 sm:p-5">
        <form onSubmit={(evento) => void salvar(evento)} className="space-y-5" noValidate>
          <div>
            <p className="text-[13px] font-semibold text-ink">Formas aceitas</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              A recepção só consegue registrar pagamentos nas formas liberadas aqui.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {FORMAS.map((forma) => {
                const ativo = metodos.includes(forma.valor)
                return (
                  <label
                    key={forma.valor}
                    className={[
                      'flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors',
                      ativo ? 'border-brand-300 bg-brand-50' : 'border-hair bg-white hover:bg-board',
                    ].join(' ')}
                  >
                    <input
                      type="checkbox"
                      checked={ativo}
                      onChange={() => alternar(forma.valor)}
                      className="mt-0.5 h-4 w-4 rounded border-hair"
                    />
                    <span>
                      <span className="block text-[12.5px] font-medium text-ink">{forma.rotulo}</span>
                      <span className="block text-[10.5px] text-muted">{forma.descricao}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </div>

          {pixSelecionado && (
            <div className="rounded-xl border border-hair bg-board/60 p-4">
              <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                <QrCode className="h-4 w-4 text-brand-600" /> Dados para o QR Code Pix
              </p>
              <p className="mt-1 text-[11px] text-muted">
                A chave e o nome ficam visíveis apenas para a equipe da clínica.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Campo label="Chave Pix" obrigatorio className="sm:col-span-2">
                  <Entrada
                    value={pixChave}
                    onChange={(e) => setPixChave(e.target.value)}
                    placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                    maxLength={120}
                  />
                </Campo>
                <Campo label="Nome do recebedor">
                  <Entrada
                    value={pixNome}
                    onChange={(e) => setPixNome(e.target.value)}
                    placeholder={usuario.nome}
                    maxLength={100}
                  />
                </Campo>
                <Campo label="Cidade">
                  <Entrada
                    value={pixCidade}
                    onChange={(e) => setPixCidade(e.target.value)}
                    placeholder="Salvador"
                    maxLength={60}
                  />
                </Campo>
              </div>
            </div>
          )}

          {erro && (
            <div
              role="alert"
              className="rounded-lg border-l-[3px] border-alerta bg-[#f8ecea] px-3 py-2 text-[12.5px] text-[#8e4a3f]"
            >
              {erro}
            </div>
          )}

          <div className="flex justify-end">
            <Botao type="submit" carregando={salvando}>
              Salvar formas de pagamento
            </Botao>
          </div>
        </form>
      </Cartao>
    </div>
  )
}
