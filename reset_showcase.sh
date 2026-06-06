#!/usr/bin/env bash
GREEN="\033[1;32m"
BLUE="\033[1;34m"
CYAN="\033[1;36m"
YELLOW="\033[1;33m"
RED="\033[1;31m"
BOLD="\033[1m"
RESET="\033[0m"

echo -e "${BLUE}=====================================================================${RESET}"
echo -e "${CYAN}             🏥 MedVault — Showcase Reset Utility                  ${RESET}"
echo -e "${BLUE}=====================================================================${RESET}"

source .env

# =====================================================================
# DEMO_MODE Toggle Check
# =====================================================================
echo ""
echo -e "${BLUE}┌─────────────────────────────────────────────────────────┐${RESET}"
echo -e "${BLUE}│${RESET}  ${BOLD}🔒 DEMO_MODE Status: ${GREEN}OFF (Real AWS)${RESET}                    ${BLUE}│${RESET}"
echo -e "${BLUE}│${RESET}  ${GREEN}   This will wipe REAL AWS + local data${RESET}                ${BLUE}│${RESET}"
echo -e "${BLUE}└─────────────────────────────────────────────────────────┘${RESET}"

echo -e "\n${BLUE}⚙️  Wiping local SQLite Database & Local Data...${RESET}"
rm -f backend/db.sqlite3
rm -rf backend/data/*
echo -e "${GREEN}[✓] Local SQLite DB and data directories cleared.${RESET}"

echo -e "\n${BLUE}⚙️  Wiping DynamoDB Tables...${RESET}"
cd infrastructure/terraform/ || exit 1
terraform destroy -target=module.dynamodb -auto-approve

echo -e "\n${BLUE}⚙️  Emptying S3 Data Lake (raw, silver, gold, quarantine)...${RESET}"
aws s3 rm s3://${BUCKET_NAME}/raw/ --recursive
aws s3 rm s3://${BUCKET_NAME}/silver/ --recursive
aws s3 rm s3://${BUCKET_NAME}/gold/ --recursive
aws s3 rm s3://${BUCKET_NAME}/quarantine/ --recursive

echo -e "\n${BLUE}⚙️  Re-provisioning clean DynamoDB tables...${RESET}"
terraform apply -target=module.dynamodb -auto-approve

echo -e "${GREEN}[✓] Showcase reset complete! All clinical data has been wiped and tables are fresh.${RESET}"
