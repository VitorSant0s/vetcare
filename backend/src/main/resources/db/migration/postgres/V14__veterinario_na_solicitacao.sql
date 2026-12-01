-- O cliente passa a escolher o veterinário no pedido de agendamento.
alter table solicitacoes_agendamento
    add column veterinario_id bigint;

alter table solicitacoes_agendamento
    add constraint fk_solicitacoes_veterinario
        foreign key (veterinario_id) references usuarios (id);
