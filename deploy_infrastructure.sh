#!/usr/bin/env bash
# =====================================================================
# MedVault — Automated Terraform Deployment Script
# =====================================================================

GREEN="\033[1;32m"
BLUE="\033[1;34m"
CYAN="\033[1;36m"
YELLOW="\033[1;33m"
RED="\033[1;31m"
BOLD="\033[1m"
RESET="\033[0m"

echo -e "${BLUE}=====================================================================${RESET}"
echo -e "${CYAN}             🏥 MedVault — Infrastructure Deployment Broker        ${RESET}"
echo -e "${BLUE}=====================================================================${RESET}"

ENV_FILE="/home/ayush/Desktop/healthcare-platform/.env"

if [ -f "$ENV_FILE" ]; then
    source "$ENV_FILE"
    if [ -n "$AWS_ACCESS_KEY_ID" ] && [ -n "$AWS_SECRET_ACCESS_KEY" ]; then
        echo -e "${GREEN}[✓] Loading cached AWS credentials from local .env config...${RESET}"
    fi
fi

if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ]; then
    echo -e "${RED}[✗] CRITICAL: AWS credentials cannot be blank. Please ensure .env is correctly formatted. Exiting...${RESET}"
    exit 1
fi

# =====================================================================
# AWS Caller Identity & Account Switch Detection
# =====================================================================
echo -e "${BLUE}🔍 Checking active AWS caller identity...${RESET}"
if ! command -v aws &> /dev/null; then
    echo -e "${RED}[✗] CRITICAL: AWS CLI (aws) is not installed. Please install it first.${RESET}"
    exit 1
fi

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text 2>/dev/null)
if [ $? -ne 0 ] || [ -z "$ACCOUNT_ID" ]; then
    echo -e "${RED}[✗] CRITICAL: Failed to authenticate with AWS. Check your credentials in .env.${RESET}"
    exit 1
fi
echo -e "${GREEN}[✓] Authenticated successfully with AWS Account: ${BOLD}${ACCOUNT_ID}${RESET}"

# Handle state reset if switching accounts
STATE_DIR="infrastructure/terraform"
LAST_ACCOUNT_FILE="${STATE_DIR}/.last_account_id"
if [ -f "$LAST_ACCOUNT_FILE" ]; then
    LAST_ACCOUNT_ID=$(cat "$LAST_ACCOUNT_FILE")
    if [ "$LAST_ACCOUNT_ID" != "$ACCOUNT_ID" ]; then
        echo -e "${YELLOW}[!] WARNING: Detected AWS account change from ${LAST_ACCOUNT_ID} to ${ACCOUNT_ID}.${RESET}"
        echo -e "${YELLOW}    Backing up old Terraform state for account ${LAST_ACCOUNT_ID}...${RESET}"
        [ -f "${STATE_DIR}/terraform.tfstate" ] && mv "${STATE_DIR}/terraform.tfstate" "${STATE_DIR}/terraform.tfstate.${LAST_ACCOUNT_ID}"
        [ -f "${STATE_DIR}/terraform.tfstate.backup" ] && mv "${STATE_DIR}/terraform.tfstate.backup" "${STATE_DIR}/terraform.tfstate.backup.${LAST_ACCOUNT_ID}"
        
        # Restore target account state if it exists
        if [ -f "${STATE_DIR}/terraform.tfstate.${ACCOUNT_ID}" ]; then
            echo -e "${GREEN}[✓] Restoring existing Terraform state for account ${ACCOUNT_ID}...${RESET}"
            mv "${STATE_DIR}/terraform.tfstate.${ACCOUNT_ID}" "${STATE_DIR}/terraform.tfstate"
            if [ -f "${STATE_DIR}/terraform.tfstate.backup.${ACCOUNT_ID}" ]; then
                mv "${STATE_DIR}/terraform.tfstate.backup.${ACCOUNT_ID}" "${STATE_DIR}/terraform.tfstate.backup"
            fi
        else
            echo -e "${BLUE}[i] No previous Terraform state found for account ${ACCOUNT_ID}. Starting fresh.${RESET}"
        fi
    fi
fi
echo "$ACCOUNT_ID" > "$LAST_ACCOUNT_FILE"

# Dynamically sync .env S3 bucket suffix to match current Account ID
NEW_BUCKET_NAME="medvault-dev-data-lake-${ACCOUNT_ID}"
python3 -c "
import os
env_file = '$ENV_FILE'
if os.path.exists(env_file):
    with open(env_file, 'r') as f:
        lines = f.readlines()
    new_lines = []
    for line in lines:
        if line.startswith('export AWS_STORAGE_BUCKET_NAME='):
            new_lines.append('export AWS_STORAGE_BUCKET_NAME=\"${NEW_BUCKET_NAME}\"\n')
        elif line.startswith('export BUCKET_NAME='):
            new_lines.append('export BUCKET_NAME=\"${NEW_BUCKET_NAME}\"\n')
        else:
            new_lines.append(line)
    with open(env_file, 'w') as f:
        f.writelines(new_lines)
" 2>/dev/null

# Replace the value inside the env file to make sure it matches
sed -i "s/export AWS_STORAGE_BUCKET_NAME=.*/export AWS_STORAGE_BUCKET_NAME=\"$NEW_BUCKET_NAME\"/g" "$ENV_FILE"
sed -i "s/export BUCKET_NAME=.*/export BUCKET_NAME=\"$NEW_BUCKET_NAME\"/g" "$ENV_FILE"

echo -e "${GREEN}[✓] Automatically synced S3 buckets in .env to current account: ${NEW_BUCKET_NAME}${RESET}"

# =====================================================================
# DEMO_MODE Toggle Check
# =====================================================================
echo ""
echo -e "${BLUE}┌─────────────────────────────────────────────────────────┐${RESET}"
echo -e "${BLUE}│${RESET}  ${BOLD}🔒 DEMO_MODE Status: ${GREEN}OFF (Real AWS)${RESET}                    ${BLUE}│${RESET}"
echo -e "${BLUE}│${RESET}  ${GREEN}   Infrastructure will be deployed to live AWS${RESET}          ${BLUE}│${RESET}"
echo -e "${BLUE}└─────────────────────────────────────────────────────────┘${RESET}"

if ! command -v terraform &> /dev/null; then
    echo -e "${RED}[✗] CRITICAL: Terraform command-line tool is not installed.${RESET}"
    exit 1
fi

echo -e "\n${BLUE}⚙️  Initializing & Deploying Live S3 Cloud Infrastructure via Terraform...${RESET}"
cd infrastructure/terraform/ || exit 1

terraform init
if [ $? -ne 0 ]; then
    echo -e "${RED}[✗] Failed to initialize Terraform. Exiting...${RESET}"
    exit 1
fi

echo -e "${BLUE}Running Terraform Apply (this will create your S3 bucket & DynamoDB tables)...${RESET}"
terraform apply -auto-approve
if [ $? -ne 0 ]; then
    echo -e "${RED}[✗] Terraform deployment failed. Verify your AWS IAM permissions and credentials.${RESET}"
    exit 1
fi

echo -e "${GREEN}[✓] Infrastructure successfully deployed! You can now run ./run_backend.sh${RESET}"
