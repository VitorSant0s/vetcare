import { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { useToast } from '../components/Toast'
import { configuracoesApi, mensagemDeErro } from '../lib/api'
import { Botao, CabecalhoPagina, Campo, Carregando, Cartao, Entrada } from '../components/ui'

export function Configuracoes() {
  const { mostrar } = useToast()
  const [minutos, setMinutos] = useState('20')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    configuracoesApi
      .alertaEspera()
      .then(({ data }) => setMinutos(String(data.minutos)))
      .catch((error) => mostrar(mensagemDeErro(error), 'erro'))
      .finally(() => setCarregando(false))
  }, [mostrar])

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault()
    setErro('')
    const valor = Number(minutos)
    if (!Number.isInteger(valor) || valor < 1 || valor > 240) {
      setErro('Informe um número inteiro entre 1 e 240 minutos.')
      return
    }
    setSalvando(true)
    try {
      const { data } = await configuracoesApi.definirAlertaEspera(valor)
      setMinutos(String(data.minutos))
      mostrar('Limite do alerta de espera atualizado.')
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <CabecalhoPagina
        titulo="Configurações"
        descricao="Parâmetros da clínica que a administração ajusta sem precisar de suporte técnico."
      />

      {carregando ? (
        <Carregando />
      ) : (
        <Cartao className="max-w-xl p-5">
          <h2 className="text-[16px] font-semibold tracking-[-0.02em]">Alerta de espera</h2>
          <p className="mt-1 text-[12.5px] text-muted">
            Quando um animal passa do limite abaixo entre a chegada e o fim do atendimento, a equipe
            recebe um alerta na recepção. A verificação roda a cada minuto.
          </p>

          <form onSubmit={salvar} className="mt-4 flex flex-wrap items-end gap-3" noValidate>
            <div className="w-40">
              <Campo label="Limite em minutos" erro={erro || undefined} obrigatorio>
                <Entrada
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={240}
                  step={1}
                  value={minutos}
                  onChange={(e) => setMinutos(e.target.value)}
                />
              </Campo>
            </div>
            <Botao type="submit" carregando={salvando}>
              <Save className="h-4 w-4" /> Salvar
            </Botao>
          </form>

          <p className="mt-4 border-t border-hair-soft pt-3 text-[11.5px] text-muted">
            O alerta é criado uma única vez por consulta e etapa. Mudar o limite não apaga alertas
            já gerados.
          </p>
        </Cartao>
      )}
    </>
  )
}
