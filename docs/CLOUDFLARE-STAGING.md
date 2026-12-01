# CASH ZONE — Cloudflare Pages staging

This is an isolated hosting fallback. It does not replace GitHub Pages or Vercel and it must not be assigned the current public domain until all acceptance tests pass.

## One-time Cloudflare setup

1. In Cloudflare, create a Pages project named **cash-zone-staging**.
2. Do not connect a production domain to this staging project.
3. In Cloudflare, create an API token with the minimum permissions required to deploy Cloudflare Pages projects (Account > Cloudflare Pages > Edit). Copy the account ID from the Cloudflare dashboard.
4. In GitHub repository Settings > Secrets and variables > Actions, add:
   - Secret `CLOUDFLARE_API_TOKEN`
   - Secret `CLOUDFLARE_ACCOUNT_ID`
   - Repository variable `CLOUDFLARE_PAGES_ENABLED` = `true`
5. Reuse the existing GitHub Actions configuration:
   - Variable `VITE_SUPABASE_URL`
   - Secret `VITE_SUPABASE_ANON_KEY` (public/publishable key only; never use a Supabase secret or service_role key in a VITE_ variable).
6. Run the workflow **CASH ZONE - Cloudflare staging** from the Actions tab.

## Safety boundary

- The workflow builds and deploys to the separate `cash-zone-staging` Pages project only.
- It never runs `wrangler pages deploy` against the current production site or changes DNS/custom domains.
- It does not run Supabase migrations, alter auth users, or modify application data.
- The Cloudflare deploy job is disabled until `CLOUDFLARE_PAGES_ENABLED=true`.
- Pull requests run the build check but do not deploy.
- The current GitHub Pages and Vercel workflows remain untouched.

## Before any future production migration

Verify the preview URL on iPhone and desktop; check signup, email confirmation, sign-in, sign-out, session persistence, OWNER access, page refresh/deep links, and browser console/network errors. Add the exact Cloudflare staging hostname to Supabase Auth's allowed redirect URLs only if OAuth/magic-link callbacks require it. Keep the existing public URL until all tests pass.

## Rollback

Disable `CLOUDFLARE_PAGES_ENABLED` or remove the Cloudflare credentials from GitHub Actions. The existing GitHub Pages/Vercel deployments remain independent.
