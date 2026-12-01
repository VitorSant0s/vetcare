# ADR-26 — Design system e componentes compartilhados

## Contexto

As telas cresceram com estilos pontuais, cores variadas e componentes duplicados. Isso dificultava
manter consistência entre o sistema interno, a recepção e o portal do cliente, além de deixar a
interface com aparência de template genérico.

## Decisão

- Adotar uma linguagem visual única, calma e clínica:
  - sálvia `#356B58` como cor principal;
  - papel `#F1F3EF` como fundo;
  - fios `#E2E8E1` para bordas;
  - raios entre 10 e 12 px;
  - tipografia **Archivo**.
- Centralizar os tokens no `index.css` e os componentes reutilizáveis em `ui.tsx`.
- Compartilhar cascas e peças entre áreas:
  - `Layout` para o sistema interno;
  - `LayoutRecepcao` para o balcão;
  - `LoginShell` para as entradas;
  - `Ficha` para a ficha da consulta na agenda e na recepção.
- Priorizar componentes acessíveis: foco visível, foco preso em modais, `aria-*`, contraste e
  navegação por teclado.
- Evitar bibliotecas de UI pesadas; a base é Tailwind + componentes próprios.

## Status

Aceita.

## Consequências

**Positivas:**
- Consistência visual entre os quatro portais.
- Menos CSS duplicado e menos decisões repetidas.
- Componentes compartilhados evoluem em um só lugar.
- Acessibilidade tratada como parte do componente, não como remendo.

**Negativas:**
- `ui.tsx` pode crescer e virar um ponto de acoplamento.
- Mudanças de token afetam todas as telas.
- A equipe precisa conhecer os componentes antes de criar novos estilos.
- A identidade visual exige revisão manual; não há Storybook nem catálogo automatizado.

## Alternativas consideradas

- **Biblioteca de componentes pronta:** aceleraria o início, mas padronizaria a aparência e
  dificultaria a identidade própria.
- **CSS por página:** simples no curto prazo, mas foi a origem da inconsistência.
- **Design system separado em pacote:** útil se houver mais de um front-end, hoje seria excesso.
