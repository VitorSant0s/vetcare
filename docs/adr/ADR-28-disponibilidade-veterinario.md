# ADR-28 — Disponibilidade semanal própria do veterinário

## Contexto

Até esta decisão, todos os veterinários compartilhavam o mesmo horário de atendimento:
08:00–18:00, em slots de 30 minutos. O único ajuste possível era bloquear um dia inteiro.

Isso impedia representar a rotina real da clínica: profissionais com manhãs livres, tardes
específicas, dias sem atendimento ou jornadas diferentes dos colegas.

## Decisão

- Cada veterinário passa a ter uma **disponibilidade semanal recorrente**, na tabela
  `horarios_veterinario` (migração V15):
  - `dia_semana` de 1 (segunda) a 7 (domingo);
  - `hora_inicio` e `hora_fim`;
  - vários intervalos por dia;
  - `ativo`.
- **Fallback:** veterinário sem nenhuma janela cadastrada continua usando 08:00–18:00 em todos os
  dias. A partir da primeira janela, valem exatamente os dias e horários cadastrados.
- As janelas precisam:
  - ficar entre 08:00 e 18:00;
  - começar e terminar em múltiplos de 30 minutos;
  - ter ao menos 30 minutos;
  - não se sobrepor no mesmo dia.
- O `DisponibilidadeService` calcula a capacidade **por slot**, contando apenas os veterinários que
  trabalham naquele dia e horário, descontando bloqueios, consultas e pedidos pendentes.
- O cliente só vê como disponível o que estiver dentro da janela do veterinário escolhido.
- O agendamento manual da recepção e a aprovação de solicitações revalidam a janela.
- **Quem edita:** o próprio veterinário ou um administrador. A recepção não edita.
- **Visão da semana:** o veterinário vê os próximos sete dias e pode cancelar consultas
  `AGENDADA`. Ele não aprova nem recusa pedidos; isso continua com a recepção.
- Ao salvar uma disponibilidade que deixaria consultas futuras fora das novas janelas, a API
  responde **409** e lista os conflitos. O veterinário precisa cancelar/remarcar antes.
- Solicitações pendentes não são canceladas automaticamente; a aprovação delas falhará se o
  horário estiver fora da nova janela.
- Alterações invalidam o cache `agenda` e são registradas em auditoria como
  `HORARIOS_VETERINARIO_ALTERADOS`.

## Status

Aceita.

## Consequências

**Positivas:**
- A agenda reflete a jornada real de cada profissional.
- O cliente não solicita horários em que o veterinário não atende.
- A clínica ganha flexibilidade sem criar horários por data manualmente.
- O fallback preserva o comportamento dos veterinários ainda não configurados.

**Negativas:**
- Mais uma tabela e mais regras de validação para manter.
- A configuração inicial é responsabilidade do veterinário ou do administrador.
- Reduzir horários exige lidar antes com consultas já marcadas.
- Pedidos pendentes podem ficar inválidos e precisam ser tratados pela recepção.
- O horário continua limitado ao intervalo padrão de 08:00–18:00 e slots de 30 minutos.

## Alternativas consideradas

- **Slots individuais por semana:** mais flexível, mas com muito mais dados e cliques.
- **Uma tabela de exceções por data:** não representava a rotina recorrente.
- **Continuar com o horário global e apenas bloquear dias:** não atendia jornadas diferentes.
- **Permitir que a recepção editasse a disponibilidade:** aumentaria o risco de alterações sem
  contexto clínico; ficou restrito ao veterinário e ao administrador.
