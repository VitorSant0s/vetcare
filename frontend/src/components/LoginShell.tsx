import { useEffect, useRef, useState, type ReactNode } from 'react'

import { clsx } from 'clsx'

type Props = {
  foto: string
  /** Miniatura embutida em base64: aparece desfocada enquanto a foto real baixa. */
  previa: string
  credito: string
  chamada: string
  /** Ponto focal da foto no banner mobile. */
  posicaoMobile?: string
  children: ReactNode
}

/**
 * Casca compartilhada das telas de entrada (equipe e cliente).
 * Foto real à esquerda, formulário sem cartão à direita.
 */
export function LoginShell({
  foto,
  previa,
  credito,
  chamada,
  posicaoMobile = 'center 30%',
  children,
}: Props) {
  const [carregada, setCarregada] = useState(false)
  const imagemRef = useRef<HTMLImageElement>(null)
  const fontePrevia = `data:image/jpeg;base64,${previa}`

  // Imagem em cache pode já estar completa antes do onLoad.
  useEffect(() => {
    if (imagemRef.current?.complete) setCarregada(true)
  }, [])

  return (
    <div className="min-h-screen bg-wall p-3 sm:p-4">
      <div className="grid min-h-[calc(100svh-1.5rem)] overflow-hidden rounded-3xl border border-hair bg-white sm:min-h-[calc(100svh-2rem)] lg:grid-cols-[1.05fr_1fr]">
        <div className="relative h-[clamp(200px,30svh,300px)] w-full overflow-hidden bg-brand-900 lg:hidden">
          <img
            src={fontePrevia}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
            style={{ objectPosition: posicaoMobile }}
          />
          <img
            src={foto}
            alt=""
            aria-hidden="true"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onLoad={() => setCarregada(true)}
            className={clsx(
              'absolute inset-0 h-full w-full object-cover transition-opacity duration-700',
              carregada ? 'opacity-100' : 'opacity-0',
            )}
            style={{ objectPosition: posicaoMobile }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c1a15]/75 via-[#0c1a15]/10 to-transparent" />
          <span className="absolute bottom-4 left-5 text-[19px] font-bold tracking-[-0.015em] text-white">
            VetCare
          </span>
        </div>

        <aside className="relative hidden bg-brand-900 lg:block">
          <img
            src={fontePrevia}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover object-[center_20%] blur-xl"
          />
          <img
            ref={imagemRef}
            src={foto}
            alt=""
            aria-hidden="true"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onLoad={() => setCarregada(true)}
            className={clsx(
              'absolute inset-0 h-full w-full object-cover object-[center_20%] transition-opacity duration-700',
              carregada ? 'opacity-100' : 'opacity-0',
            )}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0c1a15]/85 via-[#0c1a15]/20 to-transparent" />

          <div className="relative flex h-full flex-col justify-between p-8 text-white xl:p-10">
            <span className="text-[20px] font-bold tracking-[-0.015em] text-white">
              VetCare
            </span>

            <div>
              <p className="max-w-[20ch] text-[27px] leading-[1.15] font-semibold tracking-[-0.02em]">
                {chamada}
              </p>
              <p className="mt-4 text-[10px] text-white/50">{credito}</p>
            </div>
          </div>
        </aside>

        <main className="flex flex-col justify-center px-5 py-8 sm:px-9 lg:px-12">
          <div className="mx-auto w-full max-w-[360px]">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
