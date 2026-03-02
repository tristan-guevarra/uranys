.PHONY: up down seed migrate test test-unit test-int logs shell clean build restart

# ─── Docker ───
up:
	docker compose up -d --build

down:
	docker compose down

restart:
	docker compose down && docker compose up -d --build

build:
	docker compose build

# ─── Database ───
migrate:
	docker compose exec backend alembic upgrade head

seed:
	docker compose exec backend python -m app.seeds.seed_data

# ─── Testing ───
test:
	docker compose exec backend python -m pytest tests/ -v --tb=short

test-unit:
	docker compose exec backend python -m pytest tests/unit/ -v --tb=short

test-int:
	docker compose exec backend python -m pytest tests/integration/ -v --tb=short

test-local:
	cd backend && python -m pytest tests/unit/ -v --tb=short

# ─── Logs ───
logs:
	docker compose logs -f

logs-backend:
	docker compose logs -f backend

logs-worker:
	docker compose logs -f celery-worker

logs-frontend:
	docker compose logs -f frontend

# ─── Shell ───
shell:
	docker compose exec backend bash

shell-db:
	docker compose exec postgres psql -U uranys -d uranys

# ─── Cleanup ───
clean:
	docker compose down -v --remove-orphans
	docker system prune -f

# ─── Quick commands ───
status:
	docker compose ps

health:
	curl -s http://localhost:8000/health | python -m json.tool

api-docs:
	@echo "Open http://localhost:8000/api/docs"
	@which xdg-open > /dev/null 2>&1 && xdg-open http://localhost:8000/api/docs || true
