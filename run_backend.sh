#!/usr/bin/env bash
# =====================================================================
# MedVault — Django Backend Launcher (Cloud-Only)
# =====================================================================

GREEN="\033[1;32m"
BLUE="\033[1;34m"
CYAN="\033[1;36m"
YELLOW="\033[1;33m"
RED="\033[1;31m"
BOLD="\033[1m"
RESET="\033[0m"

echo -e "${BLUE}=====================================================================${RESET}"
echo -e "${CYAN}             🏥 MedVault — Backend Server Launcher                   ${RESET}"
echo -e "${BLUE}=====================================================================${RESET}"

ENV_FILE="/home/ayush/Desktop/healthcare-platform/.env"
if [ -f "$ENV_FILE" ]; then
    source "$ENV_FILE"
fi

if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
    echo -e "${RED}[✗] CRITICAL: AWS credentials not found in .env. Exiting...${RESET}"
    exit 1
fi

# =====================================================================
# DEMO_MODE Toggle Check — Always verify before launching
# =====================================================================
echo ""
echo -e "${BLUE}┌─────────────────────────────────────────────────────────┐${RESET}"
echo -e "${BLUE}│${RESET}  ${BOLD}🔒 DEMO_MODE Status Check${RESET}                               ${BLUE}│${RESET}"
echo -e "${BLUE}├─────────────────────────────────────────────────────────┤${RESET}"

# Check the hardcoded value in settings.py
DEMO_STATUS=$(python3 -c "
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname('$ENV_FILE'), 'backend'))
os.environ['DJANGO_SETTINGS_MODULE'] = 'backend.config.settings'
import django; django.setup()
from django.conf import settings
print('ON' if settings.DEMO_MODE else 'OFF')
" 2>/dev/null)

if [ "$DEMO_STATUS" = "ON" ]; then
    echo -e "${BLUE}│${RESET}  ${RED}⚠  DEMO_MODE is currently: ${BOLD}ON (LOCAL SQLITE)${RESET}          ${BLUE}│${RESET}"
    echo -e "${BLUE}│${RESET}  ${YELLOW}   Data will NOT use real AWS infrastructure!${RESET}         ${BLUE}│${RESET}"
    echo -e "${BLUE}├─────────────────────────────────────────────────────────┤${RESET}"
    echo -e "${BLUE}│${RESET}  ${YELLOW}To fix: Set DEMO_MODE = False in${RESET}                      ${BLUE}│${RESET}"
    echo -e "${BLUE}│${RESET}  ${CYAN}backend/config/settings.py (line 76)${RESET}                  ${BLUE}│${RESET}"
    echo -e "${BLUE}└─────────────────────────────────────────────────────────┘${RESET}"
    echo ""
    echo -e "${YELLOW}Do you want to continue with DEMO_MODE ON? (y/N): ${RESET}"
    read -r answer
    if [ "$answer" != "y" ] && [ "$answer" != "Y" ]; then
        echo -e "${RED}Aborted. Please disable DEMO_MODE and try again.${RESET}"
        exit 1
    fi
else
    echo -e "${BLUE}│${RESET}  ${GREEN}✓  DEMO_MODE is: ${BOLD}OFF (REAL AWS)${RESET}                      ${BLUE}│${RESET}"
    echo -e "${BLUE}│${RESET}  ${GREEN}   All data flows through live DynamoDB + S3${RESET}           ${BLUE}│${RESET}"
    echo -e "${BLUE}└─────────────────────────────────────────────────────────┘${RESET}"
fi

echo -e "\n${BLUE}[1/2] 🔍 Configuring AWS Cloud Backend...${RESET}"
export AWS_STORAGE_BUCKET_NAME="medvault-dev-data-lake-917714910805"
export DEMO_MODE="False"
echo -e "${GREEN}[✓] Data Lake Bucket: ${CYAN}${AWS_STORAGE_BUCKET_NAME}${RESET}"

cd ../../ 2>/dev/null || true
cd /home/ayush/Desktop/healthcare-platform || exit 1

echo -e "\n${BLUE}[2/2] 🐍 Starting Django REST Backend...${RESET}"
cd backend/ || exit 1

echo -e "${CYAN}Active Configuration:${RESET}"
echo -e " - ${GREEN}AWS S3 Bucket:${RESET} ${AWS_STORAGE_BUCKET_NAME}"
echo -e " - ${GREEN}Default Region:${RESET} ${AWS_DEFAULT_REGION:-ap-south-1}"
echo -e " - ${GREEN}DEMO_MODE:${RESET} ${RED}OFF${RESET} (Real AWS)"
echo ""

pip install -r requirements.txt &>/dev/null

echo -e "${GREEN}MedVault API Backend is starting up at http://127.0.0.1:8000/api ...${RESET}"
python3 manage.py runserver 127.0.0.1:8000
