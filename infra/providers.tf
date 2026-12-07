terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }
  }

  # Bucket and key are passed at `terraform init` time (see README and the pipeline):
  #   terraform init -backend-config="bucket=<state bucket>"
  backend "s3" {
    key          = "cost-optimizer/terraform.tfstate"
    region       = "eu-north-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project   = "cloud-cost-optimizer"
      Course    = "SET472"
      ManagedBy = "terraform"
    }
  }
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  name       = var.project
  account_id = data.aws_caller_identity.current.account_id
}
