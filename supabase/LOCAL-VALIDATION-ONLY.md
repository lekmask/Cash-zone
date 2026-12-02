# Local validation branch

This branch exists only to run the GitHub Actions local Supabase workflow.

- The workflow starts a disposable Supabase stack on its runner.
- It applies repository migrations to that disposable local database.
- It builds the web application.
- It does not connect to or modify the production project.
- Do not add credentials, production URLs, or secret values here.
