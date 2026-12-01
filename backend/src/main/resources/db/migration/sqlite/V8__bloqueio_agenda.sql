-- Sprint 7: bloqueio de agenda (dia de trabalho) por veterinário.

create table bloqueios_agenda (
    id integer primary key autoincrement,
    veterinario_id bigint not null,
    data date not null,
    motivo varchar(500) not null,
    criado_em timestamp not null default current_timestamp,
    constraint uk_bloqueios_veterinario_data unique (veterinario_id, data),
    constraint fk_bloqueios_veterinario foreign key (veterinario_id) references usuarios (id)
);

create index idx_bloqueios_data on bloqueios_agenda (data);
