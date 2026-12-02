# ADR-29 — Formas de pagamento do veterinário e PIX no caixa

## Contexto

O caixa da recepção oferecia todas as formas de pagamento para qualquer consulta. O veterinário
não conseguia informar o que aceitava receber nem fornecer os dados necessários para uma cobrança
PIX, e a recepção não tinha como exibir um QR Code ao tutor.

## Decisão

- Cada veterinário passa a ter uma configuração de recebimento na tabela
  `configuracoes_pagamento_veterinario` (migração V16):
  - métodos aceitos: PIX, dinheiro, crédito, débito e convênio;
  - chave PIX;
  - nome do recebedor;
  - cidade do recebedor.
- O veterinário edita a própria configuração em `/veterinario/pagamentos`. Administrador também
  pode alterar via API.
- Sem configuração, o caixa continua aceitando as formas tradicionais; PIX fica sem QR Code até
  uma chave ser cadastrada.
- O caixa consulta a configuração do veterinário da consulta e filtra as formas disponíveis.
- Quando PIX está habilitado, a recepção pode gerar e exibir um **QR Code estático** com o valor
  da consulta.
- O payload PIX é gerado no back-end seguindo o BR Code/EMV:
  - chave, nome e cidade;
  - valor da cobrança;
  - moeda 986 (BRL);
  - país BR;
  - `txid` derivado da consulta;
  - CRC16.
- O QR Code é apenas meio de cobrança. A baixa continua sendo registrada manualmente pela recepção
  no fluxo de pagamentos existente.
- A chave PIX não é exposta ao cliente; somente a equipe autenticada gera a cobrança.
- Alterações são auditadas como `CONFIGURACAO_PAGAMENTO_ALTERADA`.
- A geração da cobrança PIX é auditada como `PIX_COBRANCA_GERADA`; o registro do pagamento continua
  auditado como `PAGAMENTO_REGISTRADO`.

## Status

Aceita.

## Consequências

**Positivas:**
- O caixa respeita o que cada profissional realmente aceita.
- O tutor pode pagar por PIX sem sair da recepção.
- A chave PIX fica sob responsabilidade do veterinário.
- Não foi necessário integrar um PSP ou API bancária.

**Negativas:**
- A confirmação do PIX é manual; o sistema não detecta o pagamento automaticamente.
- Um QR estático não impede reutilização do código ou cobrança de valor diferente pelo aplicativo.
- A chave e o nome do recebedor precisam ser mantidos corretos pelo veterinário.
- Veterinários sem configuração não terão QR Code PIX até cadastrarem os dados.
- O payload depende do padrão PIX e deve ser revisto se o Banco Central alterar o BR Code.

## Alternativas consideradas

- **Integração com PSP/boleto PIX dinâmico:** confirmação automática, mas exige contrato, API e
  webhook; fora do escopo atual.
- **QR Code gerado no front-end:** reduziria código no back-end, mas espalharia a regra EMV e o
  segredo da chave pelo navegador.
- **PIX global da clínica:** mais simples, porém não respeita a configuração de cada veterinário.
