output "project_number" {
  value = data.google_project.current.number
}

output "workload_identity_provider" {
  value = google_iam_workload_identity_pool_provider.github.name
}

output "audit_service_account" {
  value = google_service_account.audit.email
}

output "audit_roles" {
  value = sort(tolist(local.audit_roles))
}
