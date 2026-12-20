# ContractFlow — Contracts, Subscriptions & Regular Payments PWA

A modern, bilingual (**English / Deutsch**) Progressive Web App for managing subscriptions, contracts, and regular payments across **Windows PC**, **Android smartphones**, and **Android tablets**, published seamlessly via **GitHub Pages**.

## Features

- **Full Cost Breakdown**: Automatic **Daily**, **Weekly**, **Monthly**, and **Yearly** cost calculations (both globally and per contract) across 7 billing cycles.
- **Visual Analytics**: Interactive percentage (`%`) donut charts by category & type, 12-month payment forecast bar chart (showing quarterly/annual spikes), and CSV/JSON backup export.
- **PDF Attachments**: Upload, preview in-app, and download contract PDFs & images stored securely in **Firebase Cloud Storage**.
- **Cancellation Deadlines & Reminders**: Automatic deadline calculation with auto-renewal roll-forward, dashboard urgency countdowns, 1-click `.ics` calendar export, and scheduled **FCM Push Notifications** via Firebase Cloud Functions.
- **Cheaper Alternative Finder**: Instant category-aware comparison links (Check24, Verivox, MyDealz, Google) plus an optional **AI Alternative Finder** using your own free Gemini API key with live Google Search.
- **Multi-Device Sync & Biometric Unlock**: Real-time **Firebase Auth + Firestore** sync across all your devices with offline caching, plus **WebAuthn Biometric Quick-Unlock** (Windows Hello & Android Fingerprint/Face).
- **Dark & Light Mode + Bilingual UI**: Instant switch between English & German (`EUR €` default, configurable currency) and Dark/Light/System theme.

---

## Quick Start (Local Development & Demo Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Even before connecting Firebase, you can click **"Try Instant Demo Mode"** to explore the full app with sample contracts.

---

## Step-by-Step Setup Guide (Firebase + GitHub Pages)

### 1. Create a Firebase Project (Blaze Free Tier — $0/mo for personal use)

1. Go to [Firebase Console](https://console.firebase.google.com/) → **Add project** → name it `contractflow`.
2. Upgrade the project to the **Blaze plan** (required for Cloud Storage & scheduled Cloud Functions; personal usage stays well inside the free tier — you can set a €1 budget alert in Google Cloud Billing).
3. Enable **Authentication**:
   - Build → Authentication → Get Started → enable **Email/Password** and **Google**.
   - Under Authentication → Settings → **Authorized domains**, add `<your-github-username>.github.io`.
4. Enable **Cloud Firestore**:
   - Build → Firestore Database → Create database (choose `eur3` / Europe).
5. Enable **Cloud Storage**:
   - Build → Storage → Get Started.
6. Register a **Web App**:
   - Project Settings (gear icon) → Your apps → Web (`</>`) → copy the config values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
7. *(Optional, for Push Notifications)*:
   - Project Settings → Cloud Messaging → Web Push certificates → **Generate key pair** (this is your `VITE_FIREBASE_VAPID_KEY`).
8. Deploy the included security rules and daily reminder Cloud Function:
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add   # select your contractflow project
   firebase deploy --only firestore:rules,storage
   cd functions && npm install && cd ..
   firebase deploy --only functions
   ```

### 2. Publish Easily via GitHub Pages

1. Create a new GitHub repository (e.g., `ContractApp`) and push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial ContractFlow PWA"
   git branch -M main
   git remote add origin https://github.com/<your-username>/ContractApp.git
   git push -u origin main
   ```
2. In your GitHub repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_VAPID_KEY` *(optional)*
3. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
4. Trigger a push (or run the workflow manually in the **Actions** tab). Within ~1 minute your live PWA is published at:
   `https://<your-username>.github.io/ContractApp/`

### 3. Install on Windows PC & Android Devices

- **Windows PC (Edge / Chrome)**: Open your GitHub Pages URL → click the **Install App** icon in the address bar → ContractFlow installs like a native desktop app and supports **Windows Hello** biometric unlock in Settings!
- **Android Smartphone & Tablet (Chrome)**: Open the URL → tap the menu (`⋮`) → **Add to Home screen / Install app** → supports **Fingerprint / Face** biometric unlock in Settings!

### 4. *(Optional)* Enable AI Cheaper Alternative Finder

1. Get a free API key at [Google AI Studio](https://aistudio.google.com/apikey).
2. In ContractFlow, open **Settings → AI Cheaper Alternative Finder**, paste your key, and click **Save**.
3. Open any contract and click **Check with AI Web Search**.
