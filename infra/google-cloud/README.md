# CASH ZONE — Google Cloud automation

## Scope and security model

This configuration provisions GitHub Workload Identity Federation (WIF) and a dedicated `cash-zone-gha-audit` service account for read-only inspection of Google Cloud project `scenic-edition-516510-v4`.

The identity receives only:
- `roles/viewer`
- `roles/logging.viewer`
- `roles/monitoring.viewer`
- `roles/serviceusage.serviceUsageViewer`

The WIF provider is restricted to repository `lekmask/Cash-zone` and branch `refs/heads/main`. GitHub uses short-lived OIDC credentials; no RSA service-account key is required.

This does not grant ChatGPT direct Google Cloud access and does not create an OWNER/admin identity. It grants no Owner, Editor, IAM administration, key creation, billing, resource deletion, deployment, or application-secret access.

## Phase 1 — Bootstrap a private Terraform state bucket

Terraform cannot create the bucket that it needs as its own remote backend before that backend is initialized. Therefore, create the bucket first with a separate, local-state bootstrap configuration.

Open Google Cloud Shell, authenticate with the authorized project administrator account, then clone the repository and enter its folder:

```bash
git clone https://github.com/lekmask/Cash-zone.git
cd Cash-zone
```

Run the bootstrap from the repository root:

```bash
cd infra/google-cloud/bootstrap
terraform init
terraform fmt -check
terraform validate
terraform plan -out=bootstrap.tfplan
```

Review the plan. It should enable the Cloud Storage API and create one private state bucket with uniform bucket-level access, public access prevention, object versioning, and deletion protection. Then apply:

```bash
terraform apply bootstrap.tfplan
terraform output -raw state_bucket_name
```

Keep the bootstrap state file private and back it up securely. Do not commit `*.tfstate`, `*.tfstate.*`, or plan files.

## Phase 2 — Initialize the main Terraform configuration with GCS state

From the repository root:

```bash
cd infra/google-cloud
terraform init -backend-config="bucket=cash-zone-tfstate-scenic-edition-516510-v4" -backend-config="prefix=terraform/state"
terraform fmt -check
terraform validate
terraform plan -out=cash-zone-gcp-wif.tfplan
```

The bucket name is configurable in `bootstrap/variables.tf`. If you change it, use the actual output value in the `terraform init -backend-config` command.

Review the plan. It should create the dedicated audit service account, WIF pool/provider, four read-only role bindings, and required APIs. It must not change existing service accounts or grant Owner/Editor.

Only after review:

```bash
terraform apply cash-zone-gcp-wif.tfplan
terraform output
```

## Phase 3 — Configure GitHub Actions repository variables

In GitHub → Settings → Secrets and variables → Actions → Variables, create:

- `GCP_PROJECT_ID` = `scenic-edition-516510-v4`
- `GCP_WIF_PROVIDER` = Terraform output `workload_identity_provider`
- `GCP_AUDIT_SERVICE_ACCOUNT` = Terraform output `audit_service_account`

Optional:
- `GCP_PROJECT_NUMBER` = Terraform output `project_number`

These are resource identifiers, not credentials, so use repository Variables. Do not add a service-account JSON key.

Then run **Google Cloud read-only audit** from Actions → Google Cloud read-only audit → Run workflow. The authenticated job is conditional on the two required variables being present.

## Guardrails and future write access

- Keep the audit identity read-only and separate from any OWNER account.
- Do not broaden roles to Owner or Editor to make a workflow pass.
- Each future write operation needs a separate service identity and resource-specific roles, ideally scoped to individual resources.
- Production changes and destructive operations must require a protected GitHub Environment and human approval.
- Never paste private keys, access tokens, PATs, or credential JSON into chat or source control.

## Verification and revocation

Verify the workflow's project description, IAM role summary, and enabled API list in its run logs. A successful repository-only job does not prove Google Cloud authentication; only a successful authenticated job does.

To stop GitHub authentication, remove the repository variables and/or remove the `roles/iam.workloadIdentityUser` binding or disable the WIF provider. Review audit logs and dependencies before deleting infrastructure.
