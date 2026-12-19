# Deploy KisanSahayak Backend on AWS (EC2 Public IP / Port 8000)

## 1. Launch an EC2 Instance (Free Tier eligible)
1. Open **AWS Console → EC2 → Launch instance**.
2. Name: `kisansahayak-api`
3. OS: **Ubuntu Server 24.04 LTS**
4. Instance type: **`t3.micro`** (or `t2.micro` on Free Tier; `t3.small` recommended if parsing all 38 PDFs frequently)
5. Key pair: Create/download a `.pem` key pair (e.g., `kisansahayak.pem`).
6. **Network / Security Group** — add Inbound rules:
   - `SSH` — Port `22` (My IP)
   - `Custom TCP` — Port `8000` (Source: `0.0.0.0/0`)
   - *(Optional for HTTPS later)* `HTTP` `80` and `HTTPS` `443` (`0.0.0.0/0`)
7. Launch and copy the instance **Public IPv4 address** (e.g., `13.200.xx.xx`).

---

## 2. Connect & Run the Backend (Docker — Recommended)
```bash
ssh -i "kisansahayak.pem" ubuntu@<EC2_PUBLIC_IP>

# Install Docker & Git
sudo apt update && sudo apt install -y docker.io git
sudo usermod -aG docker ubuntu
newgrp docker

# Clone your repo
git clone https://github.com/anil-1222222/KisanSahayak.git
cd KisanSahayak/backend-ai

# Create .env with your API keys
cat << 'EOF' > .env
KISANSAHAYAK_ENV=production
KISANSAHAYAK_CORS_ORIGINS=*
LLM_PROVIDER=auto
GROQ_API_KEY=<your-groq-key>
GROQ_MODEL=llama-3.3-70b-versatile
GROQ_VISION_MODEL=meta-llama/llama-4-scout-17b-16e-instruct
LLM_API_KEY=<your-openai-key>
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1
DATA_GOV_IN_API_KEY=<your-data-gov-in-key>
EOF

# Build & run on port 8000 (auto-restarts on reboot)
docker build -t kisansahayak-api .
docker run -d --name kisansahayak-api --restart unless-stopped \
  -p 8000:8000 --env-file .env kisansahayak-api
```

---

## 3. Verify Public URL
Open in a browser or PowerShell:
```powershell
Invoke-RestMethod http://<EC2_PUBLIC_IP>:8000/health
```
Expected response: `{"status":"ok","service":"kisansahayak-api"}`.

---

## 4. Connect Mobile App to Your AWS URL
Send your AWS URL (`http://<EC2_PUBLIC_IP>:8000` or your HTTPS domain) so we can update `mobile-app/eas.json` and rebuild the `.apk`.

> **Important for Android release APKs:** Android blocks plain `http://` traffic by default in production/release builds. Either:
> - Put **HTTPS** in front of port `8000` (recommended — e.g., Caddy/Nginx + domain, or a free SSL proxy), **or**
> - Enable `usesCleartextTraffic: true` via `expo-build-properties` before building the APK.
