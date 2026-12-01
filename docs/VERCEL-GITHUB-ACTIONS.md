# CASH ZONE — Vercel Preview via GitHub Actions

This repository uses GitHub Actions to create **Preview deployments only** on Vercel. It does not publish to Production and does not modify Supabase.

## One-time setup

1. Create or select the Vercel project for this repository. Framework: Vite; build command: `npm run build`; output directory: `dist`.
2. In Vercel Project Settings → Environment Variables, configure the Preview environment:
   - `VITE_SUPABASE_URL`: the existing Supabase project URL.
   - `VITE_SUPABASE_ANON_KEY`: the public Supabase anon JWT or `sb_publishable_...` key.
3. Do not add a Supabase `service_role` key or `sb_secret_...` key to any `VITE_...` variable.
4. In GitHub → Settings → Secrets and variables → Actions → Secrets, add:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`
5. In GitHub → Settings → Secrets and variables → Actions → Variables, add `VERCEL_PREVIEW_ENABLED` with value `true`.

The Vercel IDs are available from the linked Vercel project's settings or its local `.vercel/project.json`. Never commit the Vercel token or `.vercel` credentials.

## How to test

- A pull request targeting `main` runs the dependency install and Vite production build checks only.
- A push to a non-`main` branch runs the same checks. Once the three Vercel secrets and the enable variable are configured, it also creates an isolated Vercel Preview and smoke-tests the page and a built asset.
- After this workflow is merged into the default branch, `workflow_dispatch` can be used to request a Preview manually. The workflow still deploys Preview only.

## Production safety

This workflow intentionally contains no `vercel deploy --prod`, no domain promotion, no DNS changes, and no Supabase migrations. GitHub Pages remains untouched as the current fallback. Production migration requires a separate reviewed change after the Preview URL has been tested.
