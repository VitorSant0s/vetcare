# ADR-20 — Área operacional da recepção, triagem e alertas

## Contexto

A recepção usava o mesmo layout e a mesma agenda do sistema interno. Isso misturava o trabalho de
balcão com telas clínicas e administrativas, aumentava o número de cliques e não representava o
fluxo real do animal no dia: chegada, espera, atendimento e alta.

Também não havia um lugar próprio para o caixa, a carteira de vacinação, as solicitações do portal
do cliente e os alertas de espera.

## Decisão

- A recepção passa a ter uma **casca própria** em `/recepcao`, com login em `/recepcao/login` e
  menu orientado ao balcão (`Dia`, `Tutores`, `Vacinas`, `Solicitações`, `Financeiro`).
- O **quadro do dia** é organizado em cinco colunas: `Agendada`, `Chegou`, `Aguardando`,
  `Atendendo` e `Realizada`.
- A **etapa de triagem** (`EtapaTriagem`) é independente do status da consulta:
  - `null` → agendada;
  - `CHEGOU`, `AGUARDANDO`, `ATENDENDO`, `PRONTO`;
  - `PRONTO` é exibido como **Realizada**.
- A etapa pode ser alterada por arrastar ou pelo botão de próximo passo. A etapa `A_RECEBER` foi
  removida: cobrança é responsabilidade do caixa.
- A recepção vê apenas o **histórico de consultas** do animal, não o prontuário clínico.
- A recepção pode cancelar qualquer consulta `AGENDADA`, inclusive as que já passaram do horário e
  ficaram em aberto (falta).
- O cadastro de tutores concentra os animais em uma **gaveta**: criar, editar e remover animal
  acontece dentro do tutor, sem uma página separada de animais.
- A **carteira de vacinação** tem rota própria e versão para impressão.
- O **caixa** busca o tutor por nome ou CPF, confirma CPF + nome, escolhe a consulta e mostra o
  veterinário responsável; consultas já pagas não exibem o formulário de cobrança.
- Alertas de espera são gerados a partir de um limite configurável em `configuracoes` e têm estado
  de lido/não lido. As notificações de decisão do cliente podem ser agrupadas em um lote por tutor.

## Status

Aceita.

## Consequências

**Positivas:**
- O fluxo do balcão fica explícito e mais rápido.
- A recepção não acessa dados clínicos desnecessários.
- O quadro do dia reflete a operação real, não apenas o status administrativo da consulta.
- Caixa, vacinas, tutores e solicitações ficam no mesmo contexto operacional.

**Negativas:**
- Passam a existir duas cascas e dois conjuntos de navegação para manter.
- A etapa de triagem precisa ser sincronizada com o status da consulta.
- O quadro exige atualização frequente para não ficar defasado.
- A remoção de `A_RECEBER` exige que a equipe use o caixa para cobrança.

## Alternativas consideradas

- **Reutilizar o layout interno:** menos código, mas mantinha a recepção exposta a telas clínicas e
  administrativas.
- **Usar o status da consulta como etapa:** não representava espera e atendimento no mesmo dia.
- **Manter uma página separada de animais:** aumentava a navegação e separava o animal do tutor.
