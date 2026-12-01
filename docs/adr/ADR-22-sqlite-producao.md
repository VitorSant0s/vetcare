# ADR-22 — SQLite em produção e separação das migrations

## Contexto

O ambiente de produção roda em uma única instância EC2 pequena. Manter PostgreSQL e Redis em
containers separados consumia memória, exigia mais configuração e aumentava o custo operacional
para uma clínica de pequeno porte.

O PostgreSQL continua sendo útil no desenvolvimento local e o H2 nos testes, mas a produção precisava
de uma opção mais simples de operar e fazer backup.

## Decisão

- A produção passa a usar **SQLite em arquivo**, no volume Docker `vetcare_data`, montado em
  `/data/vetcare.db`.
- O perfil Spring `sqlite` configura:
  - `jdbc:sqlite:/data/vetcare.db`;
  - `journal_mode=WAL`, `busy_timeout=5000` e `foreign_keys=on`;
  - dialeto `org.hibernate.community.dialect.SQLiteDialect`;
  - `ddl-auto=none`, pois o Flyway é dono do esquema;
  - cache `simple` e health de Redis desativado.
- As migrations são separadas por banco:
  - `db/migration/postgres/` para PostgreSQL local e H2 dos testes;
  - `db/migration/sqlite/` para produção.
- O `docker-compose.prod.yml` sobe apenas `backend` e `frontend`, sem PostgreSQL nem Redis.
- O Dockerfile do back-end cria `/data` com o dono correto para o usuário da aplicação.
- O backup é feito pelo `.backup` do SQLite, que lida com o WAL, e não por cópia simples do arquivo
  em execução.

## Status

Aceita. Substitui, **no ambiente de produção**, as decisões de PostgreSQL da ADR-04 e de cache Redis
da ADR-08. O desenvolvimento local continua com PostgreSQL e Redis.

## Consequências

**Positivas:**
- Produção com um único container de aplicação e um volume.
- Menos memória consumida na EC2.
- Backup e restauração simples para uma clínica pequena.
- Migrations explícitas para cada banco, sem depender de geração automática.

**Negativas:**
- SQLite tem **um único escritor**; não é adequado para escala horizontal.
- As migrations precisam ser mantidas em dois conjuntos.
- Recursos específicos de PostgreSQL não podem ser usados na produção.
- O backup precisa ser consistente com o WAL.
- O cache em memória não é compartilhado entre instâncias.

## Alternativas consideradas

- **Continuar com PostgreSQL em produção:** mais robusto, mas pesado para a instância atual.
- **Usar SQLite em todos os ambientes:** reduziria a divergência, mas perderia a base de
  desenvolvimento e os testes já consolidados em PostgreSQL/H2.
- **Banco gerenciado (RDS):** mais confiável, porém com custo e complexidade maiores para o estágio
  atual do projeto.
