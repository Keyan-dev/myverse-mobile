# MyVerse Mobile (`@myverse/mobile`)

React Native (**Expo SDK 58**) client + optional **\$0 static PWA** for **MyVerse** — featuring the **Morning Light & Botanical Teal** design system and the **Verse AI** companion orb.

## Design System
- **Tokens:** `src/design/tokens.ts` (`light` default + `dark` companion mode switchable from **More → Appearance**)
- **Fonts:** `Plus Jakarta Sans` (display/headings/KPIs) + `Inter` (UI/body/data)
- **Avatar:** `src/design/VerseAvatar.tsx` (crisp pure `react-native-svg` vector orb + botanical teal leaves)
- **Shared primitives:** `MVCard`, `MVButton` (Reanimated spring press), `MVBadge`, `MVSegmentedControl`, `MVDateStepper`, `MVNavHeader`, `MVSheetModal`, `MVBottomTabBar`

## Running Locally on Your Phone (Expo Go SDK 58)

1. Start the backend server from the monorepo root:
   ```bash
   pnpm dev:server
   ```
2. Find your computer's local Wi-Fi IP and create `apps/mobile/.env.local` (**never commit `.env.local`**):
   ```env
   EXPO_PUBLIC_API_BASE_URL=http://<YOUR_LAN_IP>:3000
   ```
3. Launch Expo Go from the monorepo root:
   ```bash
   pnpm dev:mobile
   # Or if your phone is on mobile data / router blocks LAN:
   pnpm dev:mobile:tunnel
   ```
4. Open **Expo Go** on Android/iOS (SDK 58 compatible) and scan the QR code or open `exp://<YOUR_LAN_IP>:8081`.

## Local Web / PWA Preview & Production Build

Run the web dev server:
```bash
pnpm dev:pwa
```

Build the static single-page export into `apps/mobile/dist/` (git-ignored):
```bash
EXPO_PUBLIC_API_BASE_URL=https://api.yourdomain.com pnpm --filter @myverse/mobile export:web
```

> **Security:** Only `EXPO_PUBLIC_*` variables are embedded in the client bundle. Never put API keys, database URLs, JWT secrets, or AWS credentials in `apps/mobile/.env*`.

## Optional \$0 PWA Deployment

### Option A — Cloudflare Pages (Recommended, \$0/mo)
1. Push your repo to GitHub (already done).
2. In Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git** → select `myverse-mobile` (or umbrella monorepo with root `apps/mobile`).
3. Build settings:
   - **Build command:** `pnpm --filter @myverse/mobile export:web` (if building from umbrella root) or `npx expo export --platform web` (if building from `apps/mobile`)
   - **Build output directory:** `dist` (or `apps/mobile/dist`)
   - **Environment variable:** `EXPO_PUBLIC_API_BASE_URL=https://api.yourdomain.com`
4. Cloudflare automatically serves HTTPS and handles SPA fallback cleanly.
5. Add your Pages domain to `CORS_ORIGINS` on the backend Lightsail instance.

### Option B — AWS S3 + CloudFront (Always-Free Tier)
1. Create a private S3 bucket for static web assets (separate from the encrypted private Document Vault bucket!).
2. Sync the exported bundle:
   ```bash
   aws s3 sync apps/mobile/dist/ s3://<YOUR_PWA_BUCKET>/ --delete
   ```
3. Create a CloudFront distribution pointing at the S3 bucket via **Origin Access Control (OAC)** with HTTPS redirect enabled.
4. Add a custom error response in CloudFront mapping **403 / 404 → `/index.html` (HTTP 200)** so Expo Router client-side routes work on page refresh.
5. Add the CloudFront domain to `CORS_ORIGINS` on the backend.

## Tests & Checks
```bash
pnpm --filter @myverse/mobile test
pnpm --filter @myverse/mobile typecheck
pnpm --filter @myverse/mobile export:web
```
