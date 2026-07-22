.PHONY: up down logs build test pull-model backend-shell frontend-shell clean

up:
	docker compose up --build

pull-model:
	docker compose exec ollama ollama pull llama3.1

down:
	docker compose down

logs:
	docker compose logs -f

build:
	docker compose build

test:
	cd backend && pip install -r requirements.txt && pytest -v

backend-shell:
	docker compose exec backend /bin/bash

frontend-shell:
	docker compose exec frontend /bin/sh

clean:
	docker compose down -v
