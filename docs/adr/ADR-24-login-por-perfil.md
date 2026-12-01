# ADR-24 — Entradas de login separadas por perfil

## Contexto

O sistema tinha uma única tela de login para toda a equipe. Depois de autenticar, o usuário era
redirecionado para o portal do seu perfil. Isso funcionava, mas permitia que um veterinário entrasse
pela tela administrativa, que uma recepcionista usasse a tela errada e que a experiência não
deixasse claro qual porta de entrada era a correta.

## Decisão

- Cada perfil de equipe tem uma rota de entrada própria:
  - `/login` → `ADMINISTRADOR`;
  - `/recepcao/login` → `RECEPCIONISTA`;
  - `/veterinario/login` → `VETERINARIO`.
- O cliente continua com `/cliente/login`, autenticado por CPF e senha.
- O front-end envia `perfilEsperado` no corpo do login.
- O back-end valida o perfil **depois** de conferir e-mail e senha:
  - perfil correto → emite o token;
  - perfil divergente → `401` com a mensagem da entrada correta;
  - registra `LOGIN_PERFIL_NEGADO` na auditoria.
- O campo `perfilEsperado` é opcional na API para não quebrar clientes antigos. A autorização das
  rotas continua sendo feita por perfil no back-end.
- A antiga tela interna foi renomeada para “Acesse a clínica” e ganhou o texto de administrador.
- A nova tela do veterinário reutiliza a casca visual e a foto, com ícone de estetoscópio.

## Status

Aceita.

## Consequências

**Positivas:**
- Cada perfil entra pela porta correta.
- Mensagens claras quando o usuário tenta a tela errada.
- A validação no back-end impede que a regra dependa apenas da interface.
- A auditoria registra tentativas de entrada na tela errada.

**Negativas:**
- Quem tinha o link antigo de veterinário em `/login` precisa usar `/veterinario/login`.
- O campo `perfilEsperado` opcional permite que clientes da API ignorem a restrição de tela; isso é
  aceitável porque a autorização real continua no token e nas rotas.
- A área da recepção ainda aceita administrador para suporte; a restrição vale para a entrada.

## Alternativas consideradas

- **Uma única tela e redirecionamento por perfil:** era o comportamento anterior, mas confundia a
  operação.
- **Obrigar `perfilEsperado` na API:** mais rígido, porém quebraria integrações e testes existentes.
- **Criar um subdomínio por perfil:** isolamento maior, mas custo operacional desnecessário para o
  tamanho atual do sistema.
