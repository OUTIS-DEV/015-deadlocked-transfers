#!/usr/bin/env bash
# One-time setup for Codespaces / Dev Containers: dependencies, env file, seeded wallets.
set -euo pipefail
npm ci
[ -f .env ] || cp .env.example .env
npm run db:setup
echo "Ready. Start the API with: npm run api   then put it under load with: npm run load"
echo "Run the checks with: npm test"
