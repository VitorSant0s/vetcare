-- Disponibilidade semanal recorrente por veterinário.
create table horarios_veterinario (
    id bigserial primary key,
    veterinario_id bigint not null,
    dia_semana integer not null,
    hora_inicio time not null,
    hora_fim time not null,
    ativo boolean not null default true,
    criado_em timestamp with time zone not null default now(),
    atualizado_em timestamp with time zone not null default now(),
    constraint fk_horarios_veterinario foreign key (veterinario_id) references usuarios (id),
    constraint ck_horarios_veterinario_dia check (dia_semana between 1 and 7),
    constraint ck_horarios_veterinario_intervalo check (hora_inicio < hora_fim)
);

create index idx_horarios_veterinario_dia
    on horarios_veterinario (veterinario_id, dia_semana);

create unique index uk_horarios_veterinario_dia_inicio
    on horarios_veterinario (veterinario_id, dia_semana, hora_inicio);
