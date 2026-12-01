# ADR-21 — Evolução do portal do cliente: veterinário, horários e prontuário

## Contexto

A [ADR-16](ADR-16-portal-cliente.md) definiu o portal do cliente com solicitação de agendamento e
aprovação pela recepção. Na prática, o cliente continuava sem escolher o profissional, sem ver os
horários realmente livres e sem acesso ao histórico clínico do próprio pet.

A recepção também precisava lidar com pedidos sobrepostos no mesmo horário e com a expectativa do
cliente de acompanhar o atendimento depois da consulta.

## Decisão

- O cliente passa a **escolher o veterinário** no pedido. A solicitação guarda `veterinario_id`
  (migração V14), e a recepção pode manter ou trocar o profissional na aprovação.
- A disponibilidade é calculada **por veterinário e por horário**:
  - capacidade 1 por profissional;
  - desconta bloqueios de agenda, consultas e solicitações pendentes do mesmo veterinário;
  - pedidos pendentes funcionam como reserva provisória.
- O agendamento no portal usa **cards de data** (14 dias) e **cards de horário** de 30 em 30
  minutos, entre 08:00 e 18:00. Horários ocupados ficam cinza e desabilitados.
- No envio, o back-end **revalida** o horário. Se ele foi ocupado enquanto o cliente escolhia, a
  API responde **409** e o portal recarrega a grade.
- A aprovação cria a consulta com a constraint única de veterinário + horário; o banco é a última
  barreira contra dupla marcação.
- O cliente vê o **prontuário completo do próprio pet em modo somente leitura**, incluindo
  atendimentos, prescrições e vacinas. A escrita continua exclusiva da equipe.
- A **carteira de vacinação** mostra as doses aplicadas e a próxima dose, com aviso de que o
  documento não substitui a avaliação veterinária.
- A decisão da recepção (aprovação ou recusa) dispara e-mail imediatamente, com lote e status
  `ENVIADA`/`FALHA` na caixa de saída.

## Status

Aceita. Substitui parcialmente as decisões de agendamento e de autonomia do cliente da
[ADR-16](ADR-16-portal-cliente.md).

## Consequências

**Positivas:**
- O cliente escolhe o profissional e enxerga a disponibilidade real.
- Pedidos pendentes reduzem overbooking.
- O prontuário somente leitura aumenta a transparência sem permitir alteração indevida.
- A revalidação com 409 evita a sensação de “sumiço” do horário.

**Negativas:**
- A disponibilidade depende de manter consultas, bloqueios e solicitações consistentes.
- O portal passa a expor dados clínicos; isso exige controle de acesso por `tutorId`, auditoria e
  cuidado com LGPD.
- Ainda não há recuperação de senha nem cancelamento do pedido pelo cliente.
- O prontuário completo aumenta o volume de dados trafegados no portal.

## Alternativas consideradas

- **Manter a escolha do veterinário só na recepção:** mais simples, mas o cliente não conseguia
  prever com quem seria atendido.
- **Mostrar apenas “há vaga” sem horários:** não resolvia a expectativa de escolha.
- **Liberar o prontuário para edição do cliente:** risco clínico e jurídico inaceitável.
