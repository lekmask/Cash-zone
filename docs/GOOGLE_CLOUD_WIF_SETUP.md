# Google Cloud audit — Workload Identity Federation setup

The workflow `.github/workflows/google-cloud-audit.yml` is read-only. It uses GitHub OIDC / Google Workload Identity Federation (WIF); it does not need a service-account JSON key.

## 1. Required GitHub repository variables

In **lekmask/Cash-zone → Settings → Secrets and variables → Actions → Variables**, create these repository variables:

| Name | Value |
| --- | --- |
| `GCP_PROJECT_ID` | `scenic-edition-516510-v4` |
| `GCP_WIF_PROVIDER` | Full provider resource name returned by the command in section 2 |
| `GCP_AUDIT_SERVICE_ACCOUNT` | Email of the dedicated read-only audit service account |

Do not put private keys, access tokens, or JSON credentials in these variables.

## 2. Identify the existing Google Cloud resources

Run these commands in Cloud Shell while signed in to the Google account that administers project `scenic-edition-516510-v4`:

```bash
gcloud config set project scenic-edition-516510-v4

# List existing WIF pools and providers; do not create duplicates.
gcloud iam workload-identity-pools list --location=global
gcloud iam workload-identity-pools providers list \
  --location=global \
  --workload-identity-pool=POOL_ID

# Get the exact provider resource name for the GitHub variable.
gcloud iam workload-identity-pools providers describe PROVIDER_ID \
  --location=global \
  --workload-identity-pool=POOL_ID \
  --format='value(name)'

# List service accounts and choose the dedicated audit account.
gcloud iam service-accounts list --project=scenic-edition-516510-v4
```

Replace `POOL_ID` and `PROVIDER_ID` with the actual names returned by the list commands. Do not guess them.

## 3. Restrict the provider to this repository

The WIF provider must use issuer `https://token.actions.githubusercontent.com`, map at least these claims, and restrict admission to the intended repository and branch:

- Attribute mapping: `google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref`
- Attribute condition: `assertion.repository == 'lekmask/Cash-zone' && assertion.ref == 'refs/heads/main'`

If the existing provider has a broader condition or different attribute mapping, review it before changing it. Do not weaken an existing condition.

## 4. Allow this repository to impersonate the audit service account

After identifying the actual project number, pool ID, and service-account email, bind only this repository principal to the service account. Example (replace placeholders with verified values):

```bash
gcloud iam service-accounts add-iam-policy-binding AUDIT_SERVICE_ACCOUNT_EMAIL \
  --project=scenic-edition-516510-v4 \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/attribute.repository/lekmask/Cash-zone"
```

Do not grant `roles/owner`, `roles/editor`, or service-account key creation permissions to the audit identity.

## 5. Read-only permissions for the audit identity

Grant only the permissions needed to read project metadata, IAM policy, and enabled API services. Prefer a reviewed custom role if your organization requires a narrower permission set. Common predefined read roles to evaluate are:

- `roles/browser` for project/resource discovery.
- `roles/iam.securityReviewer` for reviewing IAM policies.
- `roles/serviceusage.serviceUsageViewer` for listing enabled services.

Confirm the permissions against the actual commands and your organization's policy before granting them. The workflow itself does not change IAM bindings or enable/disable APIs.

## 6. Run and verify

1. Save the three repository variables.
2. Open **Actions → Google Cloud read-only audit → Run workflow** on `main`.
3. Confirm that authentication, project verification, IAM summary, and enabled API listing all succeed.
4. If WIF resources or bindings were just created/updated, allow several minutes for IAM propagation before retrying.

The workflow deliberately fails early with a clear error if any required GitHub variable is missing or malformed. A successful GitHub commit does not prove that Google Cloud WIF is configured; only a successful workflow run confirms the end-to-end connection.
