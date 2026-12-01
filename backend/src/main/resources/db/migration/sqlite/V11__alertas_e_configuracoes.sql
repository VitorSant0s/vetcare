-- Alertas operacionais para a recepção e parâmetros configuráveis pela administração.

create table configuracoes (
    chave varchar(60) primary key,
    valor varchar(200) not null,
    atualizado_em timestamp not null default current_timestamp
);

insert into configuracoes (chave, valor) values ('alerta_espera_minutos', '20');

create table alertas (
    id integer primary key autoincrement,
    consulta_id bigint not null,
    tipo varchar(20) not null default 'ESPERA',
    etapa varchar(20) not null,
    mensagem varchar(300) not null,
    criado_em timestamp not null default current_timestamp,
    lido_em timestamp,
    lido_por bigint,
    constraint fk_alertas_consulta foreign key (consulta_id) references consultas (id),
    constraint fk_alertas_lido_por foreign key (lido_por) references usuarios (id),
    constraint ck_alertas_tipo check (tipo in ('ESPERA'))
);

create index idx_alertas_criado_em on alertas (criado_em desc);
create index idx_alertas_nao_lidos on alertas (lido_em);
create unique index uk_alertas_consulta_etapa on alertas (consulta_id, etapa);
