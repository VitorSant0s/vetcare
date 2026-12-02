import { Clock } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { EditorHorarios } from '../../components/veterinario/EditorHorarios'
import { Cartao } from '../../components/ui'

export function HorariosVeterinario() {
  const { usuario } = useAuth()

  if (!usuario) return null

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-hair bg-white px-5 py-5">
        <p className="flex items-center gap-2 text-xs font-medium tracking-widest text-brand-700 uppercase">
          <Clock className="h-4 w-4" /> Agenda
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-[-0.02em]">Meus horários</h1>
        <p className="mt-1 text-sm text-muted">
          Defina os dias e as janelas em que você atende. O portal do cliente só mostra
          horários dentro dessa disponibilidade.
        </p>
      </section>

      <Cartao className="p-4 sm:p-5">
        <EditorHorarios veterinarioId={usuario.id} nome={usuario.nome} />
      </Cartao>
    </div>
  )
}
