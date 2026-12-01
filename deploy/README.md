# Deploy na EC2

O fluxo usa GitHub Actions para testar e, se tudo passar na `main`, entrar na
EC2 por SSH, atualizar o repositório e reconstruir os containers.

O Nginx que **já existe** em outro projeto fica na frente e publica o sistema
no subdomínio. O VetCare não ocupa as portas 80/443.

```text
Internet → Nginx existente (80/443) → container vetcare-frontend (rede Docker) → backend
```

## 1. Na EC2

O repositório já deve estar clonado, com Docker e Compose instalados.

```bash
cd /caminho/do/vetcare
cp .env.example .env
# edite o .env com os valores de produção (veja abaixo)

# Descubra em qual rede o Nginx existente está:
docker inspect <container-nginx> \
  --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}'
```

No `.env` da EC2:

```dotenv
# obrigatório: segredo estável, 32+ caracteres
JWT_SECRET=uma-frase-longa-e-aleatoria-com-mais-de-32-caracteres

# O banco é SQLite, em um volume Docker. Não precisa de Postgres na EC2.
# DB_URL padrão do compose: jdbc:sqlite:/data/vetcare.db (WAL + busy_timeout)

ADMIN_EMAIL=admin@seudominio.com
ADMIN_PASSWORD=uma-senha-forte
ADMIN_NOME=Administrador

MAIL_HOST=smtp.seudominio.com
MAIL_PORT=587
MAIL_USERNAME=no-reply@seudominio.com
MAIL_PASSWORD=...
MAIL_AUTH=true
MAIL_STARTTLS=true
MAIL_FROM=no-reply@seudominio.com

# nome da rede do Nginx existente (ex.: nginx-proxy_default)
PROXY_NETWORK=nginx-proxy_default

CORS_ALLOWED_ORIGINS=https://vetcare.seudominio.com
```

O `docker-compose.prod.yml` já cria o alias `vetcare` nessa rede.

## 2. No Nginx existente

Copie o exemplo [`nginx-vetcare.conf`](nginx-vetcare.conf) para o diretório de
configurações do Nginx em uso, ajuste o domínio e recarregue:

```bash
docker compose -f <compose-do-nginx> exec nginx nginx -t
docker compose -f <compose-do-nginx> exec nginx nginx -s reload
```

O ponto essencial é o proxy para `http://vetcare:80` (o alias do container).
O bloco HTTPS está comentado no exemplo; habilite depois de emitir o
certificado.

## 3. Segredos no GitHub

Em **Settings → Secrets and variables → Actions**, crie:

| Segredo | Exemplo | Obrigatório |
|---|---|---|
| `EC2_HOST` | `54.123.45.67` ou o domínio | sim |
| `EC2_USER` | `ubuntu` | sim |
| `EC2_SSH_KEY` | conteúdo da chave privada `.pem` | sim |
| `EC2_PATH` | `/home/ubuntu/vetcare` | sim |
| `EC2_PORT` | `22` | não (padrão 22) |
| `EC2_HOST_FINGERPRINT` | saída de `ssh-keyscan -H <host>` | não |

A chave pública correspondente deve estar em `~/.ssh/authorized_keys` do
usuário da EC2, e esse usuário precisa executar Docker sem `sudo`.

## 4. O que o workflow faz

A cada push na `main`, depois de os três jobs de teste passarem:

```bash
cd "$EC2_PATH"
git pull --ff-only origin main
docker compose -f docker-compose.prod.yml up -d --build --remove-orphans
docker image prune -f
```

- O build do back-end acontece dentro do Docker (não precisa de JDK na EC2).
- O front-end é compilado e servido por Nginx, com proxy de `/api` para o
  back-end.
- O banco é um arquivo SQLite no volume `vetcare_data`, montado em `/data`.
- Se o `JWT_SECRET` não estiver definido, o deploy falha com mensagem clara.

### Backup do SQLite

O arquivo fica no volume `vetcare-prod_vetcare_data`. Para copiar uma versão
consistente (com WAL), use o backup online do SQLite:

```bash
docker compose -f docker-compose.prod.yml exec backend \
  sh -c 'apk add --no-cache sqlite >/dev/null && sqlite3 /data/vetcare.db ".backup /data/backup.db"'
docker compose -f docker-compose.prod.yml cp backend:/data/backup.db ./vetcare-backup.db
```

O banco é criado vazio na primeira subida: os dados de demonstração do
Postgres local não são migrados automaticamente.

## 5. Primeira subida manual (opcional)

Para validar antes de configurar os segredos:

```bash
cd /caminho/do/vetcare
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
curl -fsS http://127.0.0.1/actuator/health   # via Nginx existente, se já configurado
```

> Em instâncias com 1 GB de RAM, o build do back-end pode estourar a memória.
> Nesse caso, adicione 2 GB de swap ou faça o build em uma instância maior.
