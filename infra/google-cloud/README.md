# CASH ZONE — Google Cloud automation

## Scope
This Terraform setup creates a GitHub Workload Identity Federation pool/provider and a dedicated `cash-zone-gha-audit` service account. It grants only read-only roles: Viewer, Logging Viewer, Monitoring Viewer, and Service Usage Viewer. Only `lekmask/Cash-zone` on `refs/heads/main` can impersonate it.

It does NOT elevate or reuse `cash-zone-chatgpt-admin`. It grants no Owner, Editor, IAM administration, key creation, billing, resource deletion, deployment, or secret access.

## Authentication and autonomy
GitHub Actions uses OIDC and short-lived credentials. No RSA JSON key or long-lived service-account key is stored in GitHub. Google recommends Workload Identity Federation and dedicated, least-privilege service identities.

The first Terraform apply is a one-time bootstrap by an authorized human project administrator in Google Cloud Shell. Unattended automation starts only after this bootstrap and GitHub variables are configured.

## One-time bootstrap
In Google Cloud Console, select project `scenic-edition-516510-v4`, open Cloud Shell, then run:

```bash
git clone https://github.com/lekmask/Cash-zone.git
cd Cash-zone/infra/google-cloud
terraform init
terraform fmt -check
terraform validate
terraform plan -out=cash-zone-gcp-bootstrap.tfplan
```

Review the plan carefully. It should create the dedicated audit identity, federation pool/provider, four read-only role bindings, and enable the required APIs. It must not change existing service accounts or grant Owner/Editor.

Only after review:

```bash
terraform apply cash-zone-gcp-bootstrap.tfplan
terraform output
```

Keep Terraform state private. Before team use, create a restricted Cloud Storage bucket with versioning and uniform bucket-level access, then configure a GCS backend. Never commit state or plan files.

## GitHub Actions variables (not secrets)
Set these repository Actions variables from Terraform outputs:
- `GCP_PROJECT_ID` = `scenic-edition-516510-v4`
- `GCP_PROJECT_NUMBER` = output `project_number`
- `GCP_WIF_PROVIDER` = output `workload_identity_provider`
- `GCP_AUDIT_SERVICE_ACCOUNT` = output `audit_service_account`

For Terraform plans, also set `GCP_TF_STATE_BUCKET` after the private state bucket is created.

## Guardrails
- Federation is restricted to this repository and main branch.
- The identity is read-only and cannot change IAM, create keys, delete resources, deploy workloads, or read application secrets.
- Do not broaden roles to Owner or Editor to make a workflow pass.
- Each future write operation needs a separate service identity and resource-specific roles.
- Destructive operations and production changes must require a protected GitHub Environment and human review.
- Never paste private keys, access tokens, PATs, or credential JSON into chat or source control.

## Revocation
Remove the GitHub Actions variables to stop workflow authentication. Revoke federation by disabling the provider or removing the `roles/iam.workloadIdentityUser` binding. Review audit logs and dependencies before deleting resources.
