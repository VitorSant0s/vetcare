# ADR-27 — Desempenho do front-end

## Contexto

As telas de login carregavam um bundle único com todo o sistema, uma fonte externa do Google e uma
foto grande do Pexels. Em conexões móveis, o formulário demorava vários segundos para aparecer, e o
primeiro login após um deploy era ainda mais lento por causa do cold start do back-end.

## Decisão

- Servir a fonte **Archivo localmente** em `public/fonts`, com `@font-face` e `font-display: swap`.
  O Google Fonts foi removido do `index.html`.
- Fazer **code splitting por rota** com `React.lazy` e `Suspense`. As telas de login continuam
  carregadas de imediato; agenda, tutores, financeiro, portais e prontuários carregam sob demanda.
- Usar **LQIP** nas fotos de login: uma miniatura base64 de 24 px, desfocada, aparece antes da foto
  real, que entra com fade e `fetchPriority="high"`.
- No mobile, o banner de login é **full-bleed**, com altura `clamp(200px, 30svh, 300px)` e ponto
  focal por tela, em vez de uma faixa fixa de 144 px.
- Manter HTTP/2 na borda para multiplexar os assets.
- Medir o resultado: o bundle inicial caiu de aproximadamente 732 kB (206 kB gzip) para 440 kB
  (136 kB gzip), e o formulário de login passou de ~3,3 s para ~2,3 s no teste remoto.

## Status

Aceita.

## Consequências

**Positivas:**
- A tela de login aparece mais rápido, inclusive em rede móvel.
- O usuário não depende da disponibilidade do Google Fonts.
- O banner mobile mostra mais da foto e não fica reduzido a uma faixa.
- Rotas carregam apenas o código necessário.

**Negativas:**
- O code splitting cria vários chunks e exige atenção ao cache.
- A fonte local precisa ser atualizada manualmente.
- O LQIP adiciona alguns bytes de base64 ao bundle de cada tela.
- HTTP/2 depende da configuração da borda; sem ele, o ganho de multiplexação desaparece.
- O cold start do back-end continua sendo um problema separado, ligado à memória da instância.

## Alternativas consideradas

- **Manter tudo em um bundle:** simples, mas penalizava justamente a primeira tela.
- **Usar CDN de fontes:** menos arquivos no repositório, porém adicionava dependência externa e
  atrasava a renderização.
- **Carregar a foto só quando visível:** não ajudava, porque ela está acima da dobra.
