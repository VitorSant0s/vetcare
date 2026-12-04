.PHONY: up down logs api api-sqlite web test test-back test-front build

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f

api:
	cd backend && ./mvnw spring-boot:run

# Sobe a API com o banco SQLite em arquivo (mesmo perfil usado na EC2).
api-sqlite:
	mkdir -p backend/data
	cd backend && SPRING_PROFILES_ACTIVE=sqlite \
		DB_URL="$${SQLITE_DB_URL:-jdbc:sqlite:./data/vetcare.db?journal_mode=WAL&busy_timeout=5000&foreign_keys=on}" \
		./mvnw spring-boot:run

web:
	cd frontend && npm run dev

test: test-back test-front

test-back:
	cd backend && ./mvnw test

test-front:
	cd frontend && npm test

build:
	cd backend && ./mvnw -DskipTests package
	cd frontend && npm run build
