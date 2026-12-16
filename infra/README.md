# infra · Week 11

- [ ] Dockerfile per service, `docker compose up` runs the whole stack locally
- [ ] Terraform: one small VM, firewall allowing 80/443 only, least-privilege IAM role
- [ ] Remote state, `terraform plan` in CI
- [ ] Public URL for the demo, recording as backup

Never commit `*.tfstate` or `*.tfvars` (already in `.gitignore`).
