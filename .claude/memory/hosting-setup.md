---
name: hosting-setup
description: "Jak kwadrans jest hostowany: stack w repo homelab (stacks/kwadrans), wersja przypięta SHA, tunel cloudflared z CLI (bez Zero Trust)"
metadata:
  node_type: memory
  type: project
  originSessionId: 4109b87e-ddce-4b25-9ed7-c48c56ca0f88
  modified: 2026-10-06T19:08:51.744Z
---

Od 2026-12-23 produkcja działa ze stacku `stacks/kwadrans/` w repo `homelab` (laptop `~/Documents/Projects/homelab`, Pi `/opt/homelab`, host SSH `castle`). Kontenery `kwadrans` i `kwadrans-cloudflared`, obraz `ghcr.io/figielak/kwadrans:<pełny SHA>`. Szczegóły: `docs/services/kwadrans.md` w `homelab`.

Wdrożenie po zielonym CI na `master`: w `homelab` `scripts/kwadrans-version.sh && git push`, potem `ssh castle 'cd /opt/homelab && git pull --ff-only && cd stacks/kwadrans && docker compose up -d'`. Powrót: `scripts/kwadrans-version.sh <sha>`.

Baza: `/srv/homelab/data/kwadrans/db/games.db` (bind mount, w kontenerze `/app/data/games.db`). Kopie co 6 h w `/srv/homelab/data/kwadrans/backups/`. System plików kontenera jest tylko do odczytu poza `/app/data` i `/tmp`; limit RAM 256 MB.

Tunel Cloudflare `games` jest locally-managed (utworzony przez `cloudflared tunnel create` na laptopie, cert.pem i UUID.json w ~/.cloudflared laptopa).

**Why:** użytkownik nie ma i nie będzie miał Cloudflare Zero Trust; dom jest za CGNAT (brak publicznego IP), więc port forwarding odpada. Jedno źródło konfiguracji w `homelab` zamiast ręcznych zmian na Pi.
**How to apply:** nie proponuj `docker compose` w `~/kwadrans` na Pi (uruchomi starą grę ze starą bazą i drugi tunel), `docker compose pull` jako aktualizacji, `scp` compose na Pi, tunelu z dashboardu Zero Trust ani TUNNEL_TOKEN. Zmiany konfiguracji i routingu idą przez repo `homelab`. Alternatywa awaryjna: Tailscale Funnel.
