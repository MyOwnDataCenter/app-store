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
    path = [ pkgs.coreutils pkgs.nixos-rebuild pkgs.nix pkgs.util-linux pkgs.systemd ];
    serviceConfig = {
      Type = "oneshot";
      RemainAfterExit = true;
      TimeoutStartSec = "infinity";
    };
    script = builtins.readFile ./apply.sh;
  };
}
