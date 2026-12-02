variable "project_id" {
  type    = string
  default = "scenic-edition-516510-v4"
}
variable "region" {
  type    = string
  default = "europe-west1"
}
variable "github_repository" {
  type    = string
  default = "lekmask/Cash-zone"
}
variable "github_branch" {
  type    = string
  default = "main"
}
variable "workload_identity_pool_id" {
  type    = string
  default = "cash-zone-github"
}
variable "workload_identity_provider_id" {
  type    = string
  default = "github-actions"
}
variable "automation_service_account_id" {
  type        = string
  default     = "cash-zone-gha-audit"
  description = "Dedicated read-only identity; separate from the OWNER/admin account."
}
