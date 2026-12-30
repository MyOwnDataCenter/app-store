set -eu
MOUNT=${MODC_NIXOS_MOUNT:-/modc/nixos-config}
STAMP=${MODC_NIXOS_STAMP:-/var/lib/modc/nixos-config.sha256}
PENDING=${MODC_NIXOS_PENDING:-/var/lib/modc/nixos-config.pending}
DEST=${MODC_NIXOS_DEST:-/etc/nixos}
BOOTED=${MODC_NIXOS_BOOTED:-/run/booted-system}
CURRENT=${MODC_NIXOS_CURRENT:-/run/current-system}

if [ "${1:-}" = --finish ]; then
  if ! nixos-rebuild switch; then
    rm -f "$PENDING"
    echo "modc-nixos-config: nixos-rebuild failed" >&2
    exit 1
  fi
  printf '%s\n' "$MODC_NIXOS_NEW" > "$STAMP"
  rm -f "$PENDING"
  if [ "$(readlink -f "$BOOTED")" != "$(readlink -f "$CURRENT")" ]; then
    systemctl reboot
  fi
  exit 0
fi

mkdir -p "$(dirname "$STAMP")" "$DEST"
for i in $(seq 1 60); do
  if [ -d "$MOUNT" ] && [ -f "$MOUNT/configuration.nix" ]; then break; fi
  sleep 2
done
if [ ! -f "$MOUNT/configuration.nix" ]; then
  echo "modc-nixos-config: no configuration.nix on mount; skipping"
  exit 0
fi
if systemctl is-active --quiet modc-nixos-config-rebuild.service; then
  echo "modc-nixos-config: nixos-rebuild already running"
  exit 0
fi
for c in /proc/[0-9]*/cmdline; do
  pid=${c#/proc/}
  pid=${pid%/cmdline}
  [ "$pid" = "$$" ] && continue
  [ "$pid" = "$PPID" ] && continue
  line=$(tr '\0' ' ' < "$c" 2>/dev/null || true)
  case "$line" in
    *nixos-rebuild*switch*)
      echo "modc-nixos-config: nixos-rebuild already running"
      exit 0
      ;;
  esac
done
NEW=$(find "$MOUNT" -type f \( -name 'configuration.nix' -o -name 'nix-cache.conf' \) -print0 | sort -z | xargs -0 sha256sum | sha256sum)
NEW=${NEW%% *}
OLD=""
[ -f "$STAMP" ] && OLD=$(cat "$STAMP")
if [ "$NEW" = "$OLD" ]; then
  echo "modc-nixos-config: unchanged"
  exit 0
fi
if [ -f "$PENDING" ] && [ "$(cat "$PENDING")" = "$NEW" ] && [ "$(readlink -f "$BOOTED")" != "$(readlink -f "$CURRENT")" ]; then
  printf '%s\n' "$NEW" > "$STAMP"
  rm -f "$PENDING"
  systemctl reboot
  exit 0
fi
cp -a "$MOUNT/configuration.nix" "$DEST/configuration.nix"
if [ -f "$MOUNT/nix-cache.conf" ]; then
  mkdir -p /etc/nix/nix.conf.d
  cp -a "$MOUNT/nix-cache.conf" /etc/nix/nix.conf.d/99-modc-cache.conf
fi
printf '%s\n' "$NEW" > "$PENDING"
NIX_PATH="nixos-config=$DEST/configuration.nix:nixpkgs=flake:nixpkgs"
# Activation can stop this service. The rebuild unit stamps and reboots on its own.
if ! systemd-run --wait --collect --unit=modc-nixos-config-rebuild \
  --setenv=PATH="$PATH" \
  --setenv=NIX_PATH="$NIX_PATH" \
  --setenv=MODC_NIXOS_STAMP="$STAMP" \
  --setenv=MODC_NIXOS_PENDING="$PENDING" \
  --setenv=MODC_NIXOS_BOOTED="$BOOTED" \
  --setenv=MODC_NIXOS_CURRENT="$CURRENT" \
  --setenv=MODC_NIXOS_NEW="$NEW" \
  /bin/sh "$0" --finish
then
  rm -f "$PENDING"
  echo "modc-nixos-config: nixos-rebuild failed" >&2
  exit 1
fi
