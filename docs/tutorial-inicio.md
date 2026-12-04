# Tutorial: do zero ao primeiro atendimento

Este guia mostra como clonar, configurar, subir e usar o VetCare localmente.

## 1. Pré-requisitos

Confira as ferramentas:

```bash
git --version
java -version
node -v
npm -v
docker --version
docker compose version
```

Versões usadas no projeto:

- JDK **21+**;
- Node.js **22.12+**;
- Docker e Docker Compose;
- portas livres: `5173`, `8080`, `5432` e `6379`.

> No Windows, use **WSL** ou **Git Bash**. O comando `./mvnw` funciona no WSL/Git Bash; no
> PowerShell use `.\mvnw.cmd`.

## 2. Clonar o projeto

```bash
git clone <URL_DO_REPOSITORIO> vetcare
cd vetcare
```

## 3. Criar o `.env`

```bash
cp .env.example .env
```

Edite o `.env`. O mínimo para o primeiro acesso:

```dotenv
JWT_SECRET=uma-frase-longa-e-aleatoria-com-mais-de-32-caracteres
ADMIN_EMAIL=admin@vetcare.com
ADMIN_PASSWORD=uma-senha-forte
ADMIN_NOME=Administrador
```

Para gerar um segredo:

```bash
openssl rand -base64 48
```

> Nunca commite o `.env`. Ele contém o segredo JWT e senhas.

### Notificações por e-mail

Se não configurar SMTP, o sistema inicia normalmente, mas os envios de notificação falham e ficam
registrados na caixa de saída. Para testar localmente, você pode usar um MailHog:

```bash
docker run -d --name mailhog -p 1025:1025 -p 8025:8025 mailhog/mailhog
```

E no `.env`:

```dotenv
MAIL_HOST=localhost
MAIL_PORT=1025
MAIL_AUTH=false
MAIL_STARTTLS=false
```

A caixa fica em `http://localhost:8025`.

## 4. Escolher o banco

### Opção A — PostgreSQL + Redis (desenvolvimento completo)

```bash
docker compose up -d
docker compose ps
```

Esperado:

```text
vetcare-postgres   healthy
vetcare-redis      healthy
```

O PostgreSQL fica em `127.0.0.1:5432` e o Redis em `127.0.0.1:6379`.

### Opção B — SQLite (sem Docker para banco)

Não é preciso subir PostgreSQL nem Redis. No passo 5, use `make api-sqlite`; o comando cria
`backend/data` e sobrescreve o `DB_URL` do `.env` com:

```text
jdbc:sqlite:./data/vetcare.db?journal_mode=WAL&busy_timeout=5000&foreign_keys=on
```

Para rodar manualmente:

```bash
cd backend
mkdir -p data
SPRING_PROFILES_ACTIVE=sqlite \
DB_URL='jdbc:sqlite:./data/vetcare.db?journal_mode=WAL&busy_timeout=5000&foreign_keys=on' \
./mvnw spring-boot:run
```

O perfil SQLite usa cache em memória e não precisa do Redis.

## 5. Subir o back-end

Na raiz do projeto, escolha conforme o banco:

```bash
# PostgreSQL + Redis
make api

# SQLite
make api-sqlite
```

Também é possível rodar diretamente:

```bash
cd backend
./mvnw spring-boot:run
```

A API sobe em `http://localhost:8080`.

Valide:

```bash
curl http://localhost:8080/actuator/health
```

Esperado:

```json
{"groups":["liveness","readiness"],"status":"UP"}
```

Documentação interativa:

```text
http://localhost:8080/swagger-ui.html
```

### Primeiro administrador

Se ainda não existir administrador ativo, o sistema cria um a partir de:

```dotenv
ADMIN_EMAIL=...
ADMIN_PASSWORD=...
ADMIN_NOME=...
```

A senha precisa ter pelo menos **8 caracteres**. Não há seed nem conta padrão.

## 6. Subir o front-end

Em outro terminal, na raiz:

```bash
make web
```

Ou:

```bash
cd frontend
npm install
npm run dev
```

Acesse:

```text
http://localhost:5173
```

## 7. Entrar no sistema

Cada perfil tem sua própria entrada:

| Perfil | URL |
|---|---|
| Administrador | `http://localhost:5173/login` |
| Recepção | `http://localhost:5173/recepcao/login` |
| Veterinário | `http://localhost:5173/veterinario/login` |
| Cliente | `http://localhost:5173/cliente/login` |

Entre primeiro como **administrador**, usando `ADMIN_EMAIL` e `ADMIN_PASSWORD`.

## 8. Configurar a clínica

### 8.1 Criar a recepção

1. Entre em **Usuários**.
2. Crie um usuário com perfil **Recepcionista**.
3. Defina a senha inicial.

### 8.2 Criar os veterinários

1. Entre em **Veterinários**.
2. Cadastre nome, e-mail, CRMV, especialidade e senha.
3. O veterinário usa a entrada `/veterinario/login`.

### 8.3 Configurar os horários do veterinário

Entre como veterinário e abra **Meus horários** (`/veterinario/horarios`).

- Adicione as janelas de atendimento por dia da semana.
- Os horários devem ser múltiplos de 30 minutos, entre 08:00 e 18:00.
- Se nenhuma janela for cadastrada, vale o padrão da clínica: 08:00–18:00.
- Ao cadastrar a primeira janela, os dias sem janela ficam indisponíveis.

### 8.4 Configurar as formas de pagamento

Ainda como veterinário, abra **Pagamentos** (`/veterinario/pagamentos`).

- Marque dinheiro, crédito, débito, convênio e/ou PIX.
- Para PIX, informe a chave, o nome do recebedor e a cidade.
- A recepção só poderá cobrar as formas liberadas.

> O PIX do VetCare é um QR estático. A recepção exibe o código, mas a confirmação do pagamento
> continua sendo manual. Integração automática com PSP/webhook é uma evolução futura.

## 9. Primeiro tutor e primeiro cliente

1. Entre como recepção em `/recepcao/login`.
2. Abra **Tutores**.
3. Cadastre o tutor com nome, CPF, e-mail, telefone e senha do portal.
4. Abra a gaveta do tutor e cadastre o animal (nome, espécie, raça, sexo e nascimento).
5. O cliente entra em `/cliente/login` com **CPF + senha** e troca a senha no primeiro acesso.

## 10. Primeiro agendamento

1. O cliente entra no portal em `/cliente`.
2. Escolhe o pet, o veterinário, a data e um horário livre.
3. Envia o pedido.
4. A recepção abre **Solicitações** (`/recepcao/solicitacoes`), confere e aprova.
5. A consulta aparece:
   - no quadro do dia da recepção (`/recepcao`);
   - na agenda do veterinário (`/veterinario/agenda`);
   - na semana do veterinário (`/veterinario/semana`).

## 11. Recepção e caixa

No quadro `/recepcao`, a recepção move o animal entre:

```text
Chegou → Aguardando → Atendendo → Realizada
```

No **Caixa** (`/recepcao/financeiro`):

1. busque o tutor por nome ou CPF;
2. confirme os dados;
3. escolha a consulta;
4. escolha a forma de pagamento liberada pelo veterinário;
5. para PIX, clique em **Mostrar QR Code Pix** e exiba ao cliente;
6. após confirmar o recebimento, registre o pagamento.

Todo pagamento gera auditoria. A geração do QR PIX também é auditada.

## 12. Testes e build

```bash
# Back-end
cd backend && ./mvnw test

# Front-end
cd frontend && npm test

# Acessibilidade
cd frontend && npm run test:e2e

# Build de produção
make build
```

Atualmente:

- 124 testes de back-end;
- 10 testes de front-end;
- 12 testes e2e de acessibilidade.

## 13. Parar os serviços

```bash
make down
```

Para apagar também os dados do PostgreSQL/Redis de desenvolvimento:

```bash
docker compose down -v
```

> `down -v` apaga os dados. Use apenas quando quiser recomeçar do zero.

## 14. Publicar na EC2

O passo a passo de produção está em [`deploy/README.md`](../deploy/README.md), incluindo:

- Nginx global com Certbot;
- rede Docker compartilhada;
- SQLite no volume `/data`;
- deploy automático pelo GitHub Actions.

## Problemas comuns

### Porta 8080 ou 5173 ocupada

```bash
ss -ltnp | grep -E '8080|5173'
```

Encerre o processo ou mude a porta. O front-end espera a API em `localhost:8080`.

### Docker não está rodando

```bash
docker compose ps
docker compose up -d
```

### Administrador não foi criado

- Confira `ADMIN_EMAIL` e `ADMIN_PASSWORD` no `.env`.
- A senha precisa ter 8+ caracteres.
- Reinicie o back-end e procure no log:

```text
Administrador inicial criado para ...
```

### Erro de migration

Veja o log do back-end e o histórico do Flyway. Em desenvolvimento, se puder apagar os dados:

```bash
docker compose down -v
docker compose up -d
```

### Login retorna 401/403

- Use a entrada correta do perfil.
- Administrador: `/login`.
- Recepção: `/recepcao/login`.
- Veterinário: `/veterinario/login`.
- Cliente: `/cliente/login`.

### QR PIX não aparece

- O veterinário precisa liberar PIX em `/veterinario/pagamentos`.
- A chave PIX deve estar preenchida.
- A recepção precisa ter carregado a configuração do veterinário ao selecionar a consulta.

### Avisos de e-mail não saem

Configure `MAIL_HOST`, `MAIL_PORT`, autenticação e `MAIL_FROM` no `.env`, ou use MailHog no
desenvolvimento.
