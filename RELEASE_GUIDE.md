# KisanSahayak — Free GitHub Releases Guide (APK)

Follow these steps to publish **KisanSahayak** for free so anyone on Android can download and install it from GitHub Releases.

---

## 1. Push This Project to GitHub
Create a new repository on [github.com/new](https://github.com/new) (e.g. `KisanSahayak`), then run:

```powershell
cd C:\Users\WIN11\Desktop\KisanSahayak
git init
git add .
git status   # verify NO .env files appear!
git commit -m "Prepare KisanSahayak v1.0.0"
git branch -M main
git remote add origin https://github.com/<YOUR-USERNAME>/KisanSahayak.git
git push -u origin main
```

---

## 2. Deploy the Backend on Render (Required for Outside Wi-Fi)
1. Sign in to [render.com](https://render.com) with GitHub.
2. Click **New → Blueprint** and select your `KisanSahayak` repo (it uses `render.yaml`).
3. Fill in these secret environment variables in Render:
   - `GROQ_API_KEY`
   - `LLM_API_KEY`
   - `DATA_GOV_IN_API_KEY`
4. Wait for deploy to finish and verify `https://<your-render-url>/health` returns `{"status":"ok","service":"kisansahayak-api"}`.
5. If your URL is not `https://kisansahayak-api.onrender.com`, update `EXPO_PUBLIC_API_URL` in `mobile-app/eas.json`.

---

## 3. Build the Standalone `.apk` (Free Expo EAS Tier)
```powershell
npm install -g eas-cli
eas login
cd C:\Users\WIN11\Desktop\KisanSahayak\mobile-app
eas build --platform android --profile preview
```
When it completes, download the `.apk` file from the link shown in your terminal (or Expo dashboard).

---

## 4. Publish on GitHub Releases (Free Download Link)
### Option A — Manual upload (simplest)
1. Open your repo on GitHub → **Releases** → **Draft a new release**.
2. Tag: `v1.0.0`, Title: `KisanSahayak v1.0.0`.
3. Drag and drop your downloaded `.apk` file into the assets box.
4. Click **Publish release** and share the release URL with anyone!

### Option B — Automatic via GitHub Actions
1. Create an access token at [expo.dev/settings/access-tokens](https://expo.dev/settings/access-tokens).
2. Add it in GitHub → **Settings → Secrets and variables → Actions → New repository secret** as `EXPO_TOKEN`.
3. Push a version tag:
   ```powershell
   git tag v1.0.0
   git push origin v1.0.0
   ```
   GitHub Actions (`.github/workflows/release-apk.yml`) will automatically build the `.apk` and attach it to the GitHub Release.
