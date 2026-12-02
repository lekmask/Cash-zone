variable "project_id" {
  type    = string
  default = "scenic-edition-516510-v4"
}

variable "region" {
  type    = string
  default = "europe-west1"
}

variable "bucket_location" {
  type    = string
  default = "EU"
}

variable "state_bucket_name" {
  type        = string
  default     = "cash-zone-tfstate-scenic-edition-516510-v4"
  description = "Must be globally unique in Google Cloud Storage."
}
