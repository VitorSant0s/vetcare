-- Formas de pagamento aceitas pelo veterinário e dados para cobrança PIX.
create table configuracoes_pagamento_veterinario (
    id bigserial primary key,
    veterinario_id bigint not null,
    metodos varchar(200) not null,
    pix_chave varchar(120),
    pix_nome varchar(100),
    pix_cidade varchar(60),
    atualizado_em timestamp with time zone not null default now(),
    constraint fk_config_pagamento_veterinario foreign key (veterinario_id) references usuarios (id),
    constraint uk_config_pagamento_veterinario unique (veterinario_id)
);
