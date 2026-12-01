-- Agrupa em um único e-mail os avisos enviados juntos para o mesmo tutor.
alter table notificacoes
    add column lote varchar(36);

create index idx_notificacoes_lote on notificacoes (lote);
