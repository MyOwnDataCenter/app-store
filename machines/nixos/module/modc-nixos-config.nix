{ lib, pkgs, ... }:
{
  # Mount path is /modc/nixos-config. VMs add a 9p/virtiofs fstab entry in the
  # image flake; Incus disk devices provide the path for containers (no fstab).

  # A flake build points NIX_PATH at flake:nixpkgs and leaves flakes disabled,
  # so nixos-rebuild cannot resolve <nixpkgs>. Turn flakes on and name nixos-config.
  nixpkgs.flake.setNixPath = false;
  nix.settings.experimental-features = [ "nix-command" "flakes" ];
  nix.nixPath = [
    "nixos-config=/etc/nixos/configuration.nix"
    "nixpkgs=flake:nixpkgs"
  ];

  systemd.services.modc-nixos-config-apply = {
    description = "Apply MODC NixOS configuration from mounted share";
    wantedBy = [ "multi-user.target" ];
    after = [ "local-fs.target" "network-online.target" ];
    wants = [ "network-online.target" ];
    # No gawk: a path= unit does not get it, and awk made the first boot exit 127.
    path = [ pkgs.coreutils pkgs.nixos-rebuild pkgs.nix pkgs.util-linux ];
    serviceConfig = {
      Type = "oneshot";
      RemainAfterExit = true;
      TimeoutStartSec = "infinity";
    };
    script = ''
      set -eu
      MOUNT=/modc/nixos-config
      STAMP=/var/lib/modc/nixos-config.sha256
      DEST=/etc/nixos
      mkdir -p /var/lib/modc "$DEST"
      # Wait up to ~2 minutes for the share (slow virtiofs/9p or Incus disk).
      for i in $(seq 1 60); do
        if [ -d "$MOUNT" ] && [ -f "$MOUNT/configuration.nix" ]; then break; fi
        sleep 2
      done
      if [ ! -f "$MOUNT/configuration.nix" ]; then
        echo "modc-nixos-config: no configuration.nix on mount; skipping"
        exit 0
      fi
      # A pasted configuration.nix replaces this unit. If it starts again while
      # this rebuild is still activating, leave the running rebuild alone.
      for c in /proc/[0-9]*/cmdline; do
        pid=''${c#/proc/}
        pid=''${pid%/cmdline}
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
      NEW=''${NEW%% *}
      OLD=""
      [ -f "$STAMP" ] && OLD=$(cat "$STAMP")
      if [ "$NEW" = "$OLD" ]; then
        echo "modc-nixos-config: unchanged"
        exit 0
      fi
      cp -a "$MOUNT/configuration.nix" "$DEST/configuration.nix"
      if [ -f "$MOUNT/nix-cache.conf" ]; then
        mkdir -p /etc/nix/nix.conf.d
        cp -a "$MOUNT/nix-cache.conf" /etc/nix/nix.conf.d/99-modc-cache.conf
      fi
      # Stamp first so the generation this switch installs sees the same files
      # and does not start a second rebuild. A failed switch clears it.
      printf '%s\n' "$NEW" > "$STAMP"
      export NIX_PATH="nixos-config=/etc/nixos/configuration.nix:nixpkgs=flake:nixpkgs"
      if ! nixos-rebuild switch; then
        rm -f "$STAMP"
        echo "modc-nixos-config: nixos-rebuild failed" >&2
        exit 1
      fi
      if [ "$(readlink -f /run/booted-system)" != "$(readlink -f /run/current-system)" ]; then
        systemctl reboot
      fi
    '';
  };
}
