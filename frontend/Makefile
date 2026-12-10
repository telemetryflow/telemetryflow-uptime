# =============================================================================
# TelemetryFlow-Uptime Makefile
# Standard TFO Development and Deployment Automation
# =============================================================================
#
# Usage:
#   make help          - Show this help message
#   make dev           - Start development server
#   make build         - Build for production
#   make docker-build  - Build Docker image
#   make up            - Start with Docker Compose
#
# =============================================================================

# -----------------------------------------------------------------------------
# Variables
# -----------------------------------------------------------------------------
APP_NAME := telemetryflow-viz
VERSION := $(shell grep '"version"' package.json | sed 's/.*"version": "\(.*\)".*/\1/')
DOCKER_REGISTRY := telemetryflow
DOCKER_IMAGE := $(DOCKER_REGISTRY)/$(APP_NAME)
DOCKER_TAG := $(VERSION)

# Colors for output
RED := \033[0;31m
GREEN := \033[0;32m
YELLOW := \033[0;33m
BLUE := \033[0;34m
MAGENTA := \033[0;35m
CYAN := \033[0;36m
NC := \033[0m # No Color

# -----------------------------------------------------------------------------
# Default target
# -----------------------------------------------------------------------------
.DEFAULT_GOAL := help

# -----------------------------------------------------------------------------
# Help
# -----------------------------------------------------------------------------
.PHONY: help
help: ## Show this help message
	@echo ""
	@echo "$(CYAN)╔═══════════════════════════════════════════╗$(NC)"
	@echo "$(CYAN)║     TelemetryFlow-Uptime Makefile v$(VERSION)     ║$(NC)"
	@echo "$(CYAN)╚═══════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "$(YELLOW)Usage:$(NC) make $(GREEN)<target>$(NC)"
	@echo ""
	@awk 'BEGIN {FS = ":.*##"; printf ""} /^[a-zA-Z_-]+:.*?##/ { printf "  $(GREEN)%-20s$(NC) %s\n", $$1, $$2 } /^##@/ { printf "\n$(YELLOW)%s$(NC)\n", substr($$0, 5) } ' $(MAKEFILE_LIST)
	@echo ""

##@ Development

.PHONY: install
install: ## Install dependencies
	@echo "$(CYAN)📦 Installing dependencies...$(NC)"
	pnpm install

.PHONY: dev
dev: ## Start development server with hot reload
	@echo "$(CYAN)🚀 Starting development server...$(NC)"
	pnpm dev

.PHONY: build
build: ## Build for production
	@echo "$(CYAN)🔨 Building for production...$(NC)"
	pnpm build

.PHONY: build-dev
build-dev: ## Build for development (with sourcemaps)
	@echo "$(CYAN)🔨 Building for development...$(NC)"
	pnpm build:dev

.PHONY: preview
preview: ## Preview production build locally
	@echo "$(CYAN)👁️ Starting preview server...$(NC)"
	pnpm preview

.PHONY: type-check
type-check: ## Run TypeScript type checking
	@echo "$(CYAN)🔍 Running type check...$(NC)"
	pnpm type-check

.PHONY: lint
lint: ## Run ESLint and fix issues
	@echo "$(CYAN)🔧 Running linter...$(NC)"
	pnpm lint

.PHONY: clean
clean: ## Remove build artifacts and dependencies
	@echo "$(CYAN)🧹 Cleaning project...$(NC)"
	pnpm clean

.PHONY: clean-all
clean-all: clean ## Deep clean including cache
	@echo "$(CYAN)🧹 Deep cleaning...$(NC)"
	rm -rf .vite .turbo .eslintcache

##@ Docker

.PHONY: docker-build
docker-build: ## Build Docker image
	@echo "$(CYAN)🐳 Building Docker image: $(DOCKER_IMAGE):$(DOCKER_TAG)$(NC)"
	docker build -t $(DOCKER_IMAGE):$(DOCKER_TAG) .
	docker tag $(DOCKER_IMAGE):$(DOCKER_TAG) $(DOCKER_IMAGE):latest

.PHONY: docker-build-dev
docker-build-dev: ## Build Docker image with mock enabled
	@echo "$(CYAN)🐳 Building Docker image (dev mode)...$(NC)"
	docker build \
		--build-arg TELEMETRYFLOW_USE_MOCK=true \
		-t $(DOCKER_IMAGE):$(DOCKER_TAG)-dev .

.PHONY: docker-push
docker-push: ## Push Docker image to registry
	@echo "$(CYAN)📤 Pushing Docker image...$(NC)"
	docker push $(DOCKER_IMAGE):$(DOCKER_TAG)
	docker push $(DOCKER_IMAGE):latest

.PHONY: docker-run
docker-run: ## Run Docker container locally
	@echo "$(CYAN)🐳 Running Docker container...$(NC)"
	docker run -d \
		--name $(APP_NAME) \
		-p 3100:80 \
		$(DOCKER_IMAGE):$(DOCKER_TAG)
	@echo "$(GREEN)✅ Container started at http://localhost:3100$(NC)"

.PHONY: docker-stop
docker-stop: ## Stop and remove Docker container
	@echo "$(CYAN)🛑 Stopping Docker container...$(NC)"
	docker stop $(APP_NAME) || true
	docker rm $(APP_NAME) || true

.PHONY: docker-logs
docker-logs: ## Show Docker container logs
	docker logs -f $(APP_NAME)

.PHONY: docker-shell
docker-shell: ## Open shell in Docker container
	docker exec -it $(APP_NAME) /bin/sh

##@ Docker Compose

.PHONY: up
up: ## Start services with Docker Compose (mock mode)
	@echo "$(CYAN)🚀 Starting TelemetryFlow-Uptime (mock mode)...$(NC)"
	docker compose up -d telemetryflow-viz
	@echo "$(GREEN)✅ Dashboard available at http://localhost:3100$(NC)"

.PHONY: up-prod
up-prod: ## Start production services (with nginx + SSL)
	@echo "$(CYAN)🚀 Starting production stack...$(NC)"
	docker compose --profile production up -d
	@echo "$(GREEN)✅ Production stack started$(NC)"

.PHONY: up-full
up-full: ## Start full stack (with collector)
	@echo "$(CYAN)🚀 Starting full stack with collector...$(NC)"
	docker compose --profile full up -d
	@echo "$(GREEN)✅ Full stack started$(NC)"

.PHONY: up-all
up-all: ## Start complete production stack
	@echo "$(CYAN)🚀 Starting complete production stack...$(NC)"
	docker compose --profile production --profile full up -d
	@echo "$(GREEN)✅ Complete stack started$(NC)"

.PHONY: up-demo
up-demo: ## Start demo environment
	@echo "$(CYAN)🎬 Starting demo environment...$(NC)"
	docker compose -f docker-compose.demo.yml up -d
	@echo "$(GREEN)✅ Demo environment started at http://localhost:3100$(NC)"

.PHONY: up-local
up-local: ## Start local development environment
	@echo "$(CYAN)🔧 Starting local environment...$(NC)"
	docker compose -f docker-compose.local.yml up -d

.PHONY: down
down: ## Stop all Docker Compose services
	@echo "$(CYAN)🛑 Stopping services...$(NC)"
	docker compose down

.PHONY: down-all
down-all: ## Stop and remove all services, volumes, networks
	@echo "$(CYAN)🛑 Stopping and cleaning up...$(NC)"
	docker compose --profile production --profile full down -v
	docker compose -f docker-compose.demo.yml down -v 2>/dev/null || true
	docker compose -f docker-compose.local.yml down -v 2>/dev/null || true

.PHONY: restart
restart: down up ## Restart services

.PHONY: logs
logs: ## Show Docker Compose logs
	docker compose logs -f

.PHONY: logs-viz
logs-viz: ## Show TelemetryFlow-Uptime logs only
	docker compose logs -f telemetryflow-viz

.PHONY: ps
ps: ## Show running containers
	docker compose ps

##@ Database & Storage

.PHONY: volumes
volumes: ## List Docker volumes
	@echo "$(CYAN)📁 TelemetryFlow volumes:$(NC)"
	docker volume ls | grep -E "telemetryflow|tfo-"

.PHONY: clean-volumes
clean-volumes: ## Remove all TelemetryFlow volumes
	@echo "$(YELLOW)⚠️  Removing all TelemetryFlow volumes...$(NC)"
	docker volume ls -q | grep -E "telemetryflow|tfo-" | xargs -r docker volume rm

##@ Testing & Quality

.PHONY: check
check: type-check lint ## Run all checks (type-check + lint)
	@echo "$(GREEN)✅ All checks passed$(NC)"

.PHONY: ci
ci: install check build ## Run CI pipeline
	@echo "$(GREEN)✅ CI pipeline completed$(NC)"

##@ Release

.PHONY: version
version: ## Show current version
	@echo "$(CYAN)📌 Version: $(VERSION)$(NC)"

.PHONY: release
release: check build docker-build docker-push ## Build and push release
	@echo "$(GREEN)✅ Release $(VERSION) completed$(NC)"

.PHONY: tag
tag: ## Create git tag for current version
	@echo "$(CYAN)🏷️ Creating tag v$(VERSION)...$(NC)"
	git tag -a v$(VERSION) -m "Release v$(VERSION)"
	@echo "$(YELLOW)Run 'git push origin v$(VERSION)' to push the tag$(NC)"

##@ Utilities

.PHONY: info
info: ## Show project information
	@echo ""
	@echo "$(CYAN)╔═══════════════════════════════════════════════════════════════╗$(NC)"
	@echo "$(CYAN)║                    TelemetryFlow-Uptime Info                     ║$(NC)"
	@echo "$(CYAN)╚═══════════════════════════════════════════════════════════════╝$(NC)"
	@echo ""
	@echo "  $(YELLOW)Application:$(NC)  $(APP_NAME)"
	@echo "  $(YELLOW)Version:$(NC)      $(VERSION)"
	@echo "  $(YELLOW)Docker Image:$(NC) $(DOCKER_IMAGE):$(DOCKER_TAG)"
	@echo ""
	@echo "  $(YELLOW)Node:$(NC)         $(shell node -v 2>/dev/null || echo 'not installed')"
	@echo "  $(YELLOW)pnpm:$(NC)         $(shell pnpm -v 2>/dev/null || echo 'not installed')"
	@echo "  $(YELLOW)Docker:$(NC)       $(shell docker -v 2>/dev/null | cut -d' ' -f3 | tr -d ',' || echo 'not installed')"
	@echo ""

.PHONY: ports
ports: ## Show service ports
	@echo ""
	@echo "$(CYAN)🔌 Service Ports:$(NC)"
	@echo "  $(GREEN)TelemetryFlow-Uptime:$(NC)  http://localhost:3100"
	@echo "  $(GREEN)OTLP gRPC:$(NC)          localhost:4317"
	@echo "  $(GREEN)OTLP HTTP:$(NC)          localhost:4318"
	@echo "  $(GREEN)WebSocket:$(NC)          localhost:4319"
	@echo ""

.PHONY: open
open: ## Open dashboard in browser
	@echo "$(CYAN)🌐 Opening dashboard...$(NC)"
	@which xdg-open > /dev/null && xdg-open http://localhost:3100 || \
	 which open > /dev/null && open http://localhost:3100 || \
	 echo "$(YELLOW)Please open http://localhost:3100 in your browser$(NC)"

# -----------------------------------------------------------------------------
# Aliases
# -----------------------------------------------------------------------------
.PHONY: start stop status
start: up ## Alias for 'up'
stop: down ## Alias for 'down'
status: ps ## Alias for 'ps'
