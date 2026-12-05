#!/usr/bin/env bash
# Read-only check of the server's own settings. Changes nothing. Run on the VPS:  sudo bash deploy/server-check.sh
# Each line starts with OK, WARN or INFO. Fix every WARN, then run it again.
cd "$(dirname "$0")/.."
ok()   { echo "OK    $*"; }
warn() { echo "WARN  $*"; }
info() { echo "INFO  $*"; }

# 1. Which ports answer from outside. Only 22 (SSH), 80 and 443 should; 3300 and 5432 must stay on the machine itself.
if command -v ss >/dev/null; then
  while read -r addr; do
    port="${addr##*:}"; host="${addr%:*}"
    case "$host" in 127.0.0.1|::1|\[::1\]|localhost) continue ;; esac
    case "$port" in 22|80|443) ok "port $port is open to the internet (expected)";; *) warn "port $port listens on $host: close it or bind it to 127.0.0.1";; esac
  done < <(ss -H -tln | awk '{print $4}' | sort -u)
fi

# 2. Firewall.
if command -v ufw >/dev/null; then
  ufw status | grep -q "Status: active" && ok "ufw firewall is on" || warn "ufw firewall is off: allow 22, 80, 443 first (ufw allow 22,80,443/tcp), then ufw enable"
else
  info "ufw is not installed (a provider firewall also counts: check your VPS panel)"
fi

# 3. SSH.
sshd_opt() { sshd -T 2>/dev/null | awk -v k="$1" '$1==k {print $2}'; }
[ "$(sshd_opt passwordauthentication)" = "no" ] && ok "SSH password login is off (keys only)" || warn "SSH accepts passwords: use keys and set PasswordAuthentication no"
case "$(sshd_opt permitrootlogin)" in no|prohibit-password|without-password) ok "root cannot sign in over SSH with a password";; *) warn "root can sign in over SSH with a password: set PermitRootLogin prohibit-password";; esac
systemctl is-active --quiet fail2ban 2>/dev/null && ok "fail2ban is running (blocks repeated wrong SSH logins)" || warn "fail2ban is not running: apt-get install -y fail2ban"

# 4. Updates.
dpkg -s unattended-upgrades >/dev/null 2>&1 && ok "automatic security updates are installed" || warn "apt-get install -y unattended-upgrades && dpkg-reconfigure -plow unattended-upgrades"
[ -f /var/run/reboot-required ] && warn "the server needs a reboot to finish updates"

# 5. HRMS itself.
[ -f .env.production ] && { [ "$(stat -c %a .env.production)" -le 600 ] && ok ".env.production is private (mode $(stat -c %a .env.production))" || warn ".env.production is readable by other users: chmod 600 .env.production"; }
grep -q '^COOKIE_SECURE' .env.production 2>/dev/null || info "COOKIE_SECURE is set by docker-compose.prod.yml (true)"
curl -fsS --max-time 5 http://127.0.0.1:${APP_PORT:-3300}/api/health >/dev/null && ok "app health check answers" || warn "app health check failed"

# 6. Backups.
latest="$(ls -1t "${BACKUP_DIR:-$HOME/hrms-backups}"/db-*.sql.gz 2>/dev/null | head -1)"
if [ -n "$latest" ]; then
  age=$(( ( $(date +%s) - $(stat -c %Y "$latest") ) / 3600 ))
  [ "$age" -le 30 ] && ok "newest database backup is ${age}h old" || warn "newest database backup is ${age}h old: is the cron job running?"
else
  warn "no database backup found: see deploy/backup.sh"
fi
crontab -l 2>/dev/null | grep -q "backup.sh" && ok "backup cron job is set" || warn "no backup cron job: crontab -e, add the line from deploy/backup.sh"
info "Also check by hand: backups are copied OFF this server, and a restore has been tested once."
