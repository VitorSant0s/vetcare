-- O cliente passa a escolher o veterinário no pedido de agendamento.
-- SQLite não aceita ADD CONSTRAINT depois da tabela criada; a FK vai na coluna.
alter table solicitacoes_agendamento
    add column veterinario_id bigint references usuarios (id);
