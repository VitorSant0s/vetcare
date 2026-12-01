# ADR-25 — IP real do cliente atrás do proxy e rate limit

## Contexto

O back-end roda atrás de dois Nginx: o Nginx global da EC2 e o Nginx do container do front-end. Sem
tratamento dos headers de proxy, `request.remoteAddr` era o IP do container do front-end.

Consequências observadas:
- todas as pessoas atrás do mesmo Nginx compartilhavam o mesmo balde do rate limit;
- cinco tentativas erradas de uma pessoa bloqueavam o e-mail para todos;
- a auditoria registrava o IP do proxy, não o do cliente.

## Decisão

- O Nginx global **sobrescreve** o `X-Forwarded-For` com `$remote_addr`, impedindo que o navegador
  falsifique o próprio IP.
- O Nginx do front-end acrescenta o proxy à cadeia com `$proxy_add_x_forwarded_for` e preserva
  `X-Forwarded-Proto` e `X-Forwarded-Host`.
- O back-end usa `SERVER_FORWARD_HEADERS_STRATEGY=framework` para respeitar os headers do proxy.
- O `LoginRateLimiter` usa o **primeiro IP** de `X-Forwarded-For`; se o header não existir, usa
  `request.remoteAddr`.
- A chave do rate limit continua sendo `IP + identificador` (e-mail), agora com o IP real.
- A auditoria também usa o primeiro IP de `X-Forwarded-For`.
- A confiança no header é limitada ao Nginx global. Se um CDN for adicionado na frente, ele precisa
  configurar `real_ip`/`CF-Connecting-IP` corretamente.

## Status

Aceita. Complementa a ADR-18.

## Consequências

**Positivas:**
- Cada cliente tem seu próprio balde de tentativas.
- Um usuário não bloqueia o e-mail dos outros.
- A auditoria passa a registrar o IP correto.
- O cabeçalho não pode ser falsificado passando pelo Nginx global.

**Negativas:**
- A configuração depende de o Nginx global sobrescrever o header; se ele for trocado, a premissa
  muda.
- Adicionar Cloudflare, balanceador ou outro proxy exige revisar a cadeia.
- Testes precisam cobrir o caso de dois clientes atrás do mesmo proxy.

## Alternativas consideradas

- **Usar `request.remoteAddr` diretamente:** simples, mas mantinha o bloqueio compartilhado.
- **Confiar cegamente em qualquer `X-Forwarded-For`:** permitiria falsificação pelo navegador.
- **Rate limit apenas por e-mail:** evitaria o problema do proxy, mas facilitaria abuso distribuído.
