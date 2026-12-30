# JusticeLine Africa — Local Setup Guide

Project Root: `C:\Users\HP\Videos\Africa_Justiceline`

```powershell
Set-Location "C:\Users\HP\Videos\Africa_Justiceline"

# 1. Start PostgreSQL 16 (Terminal 1)
npm.cmd run db:local:start   # OR: docker compose up -d

# 2. Push schema & seed dev accounts (Terminal 2)
npm.cmd run db:generate
npm.cmd run db:push
npm.cmd run db:seed

# 3. Build & start API, Worker, Web
npm.cmd run build
node apps/api/dist/main.js
node apps/worker/dist/main.js
Set-Location apps/web; npx.cmd next start -p 3000
```

URLs: Web `http://localhost:3000`, API `http://localhost:4000/api/v1`, Swagger `http://localhost:4000/api/docs`, Child Protection `http://localhost:3000/child-protection`, Verified Organisations `http://localhost:3000/organisations`, Public Impact `http://localhost:3000/impact`.
