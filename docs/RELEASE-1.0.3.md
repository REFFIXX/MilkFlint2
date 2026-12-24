# MilkFlint2 1.0.3

OpenWrt `main` (`dad8b7a1014e362f79dc80c8f76438d6b224a28b`) · kernel **6.18** · GL.iNet GL-MT6000 (Flint 2) only · **Monokai milk** theme.

## Highlights

- **DNS per network:** Under **Network → VLANs & ports**, set one or more IPv4 DNS addresses in each network's DHCP settings. Existing DHCP options, including tagged options, are preserved.
- **DNS servers on another subnet:** The DNS page accepts a routed Pi-hole, AdGuard Home, or other IPv4 resolver. Per-network DNS settings add a firewall rule allowing only those destination addresses on TCP/UDP port 53. Routing and the resolver's own firewall still need to permit the traffic.
- **AdGuard Home 1.0.3:** The image builds AdGuard Home v1.0.3 with its redesigned `client_v2` interface.

## Upgrade notes

- **Keep settings: ON** when upgrading from MilkFlint2 **1.0.0** through **1.0.2**.
- **Keep settings: OFF** (`sysupgrade -n`) when coming from GL.iNet stock or official OpenWrt.

## On-router checks

- A wired device and a phone both show online.
- The WAN link is up.
- Settings from the previous version are still there.
- Set a per-network DNS server and confirm a client receives it in its DHCP lease.
- Set a DNS server on another subnet and confirm the client can query it.
- Confirm AdGuard Home reports v1.0.3 and opens its updated interface.
