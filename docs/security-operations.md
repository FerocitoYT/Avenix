# Security operations
- Turnstile: create a managed widget in Cloudflare for axyon.es and www.axyon.es. Set NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY, then NEXT_PUBLIC_AXYON_TURNSTILE_ENABLED=true and redeploy. Verify real registration before advertising it. Missing or invalid tokens fail closed when enabled.
- Schedule authenticated GET /api/cron/security-cleanup daily, GET /api/cron/mail according to hosting limits, and GET /api/cron/creem-reconcile only after real payment verification. Use Authorization: Bearer CRON_SECRET. Never log the secret.
- Never rotate ENCRYPTION_MASTER_KEY without migrating all encrypted Discord credentials and TOTP secrets in both web and bot.
- Before an incident: enable database backups/PITR, verify retention, practice restoration in a separate database, document recovery access and maintain a secure offline backup of admin TOTP recovery codes.
- After an incident: disable compromised accounts, revoke sessions, preserve logs, rotate affected external credentials, review payment evidence and licenses, notify affected users where required. Do not retry charges blindly.
- Dependency upgrades must update the lockfile with npm, pass build and authorization/payment regression tests before production deployment.

- Staff MFA: after every active administrator/employee enrolls and stores recovery codes, set AXYON_ADMIN_TOTP_REQUIRED=true. Protected server requests reject staff without enrolled TOTP. Test with a separate staff account first. The Security Center remains available for enrollment.
- Public /status checks web/database and maintenance status. Payments and bots remain explicitly unmonitored until external probes exist. Host status independently for outage visibility.
- Admin /admin/seguridad shows operational risk indicators, not fraud verdicts. Review before taking action.
