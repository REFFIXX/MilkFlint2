#!/usr/bin/env python3
"""Only what this router has gets into its firmware.

    check-router.py                       the source: packages, pages, ports, and names
    check-router.py image ROOTFS BIN...   the finished root file system and the images
    check-router.py --self-test

milkflint/router.json says what the router has. Code comes over from MilkFlint2 to
routers with fewer ports, no screen, or no Wi-Fi. A page, driver, or port name that does
not fit there still compiles, so this looks for them. The list says what is allowed: a
new chip or a new page that nobody thought of stops the build until a person has looked.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UI = "milkflint/ui/src/features"
FILES = "package/milkflint/milkflint-ui/files"

# Packages that are for a certain chip or part. One of these is only allowed by its name.
HARDWARE = re.compile(
    r"kmod-(mt7\d|mt76x|ath\d|iwl|rt2|rtl8|rtw|brcm|sfp|phy-|dsa-|switch-|hwmon-(?!core)|backlight|drm-|input-touchscreen|i2c-gpio|leds-).*"
    r"|mt7\d.*firmware|(rtl8|airoha|ath\d|brcm|iwl).*firmware|glinet-panel-ui|mipi-dbi.*|udhcpsnoop|.*-lcd-control"
)
WIFI_PROGRAMS = re.compile(r"(wpad|hostapd|wpa-supplicant)(-.*)?|usteer|dawn|mesh11sd|iwinfo-.*")
# In every image of this processor family, or of no chip
COMMON = {"kmod-hwmon-core", "hostapd-common", "kmod-phy-package", "kmod-leds-gpio", "kmod-phy-mtk-tphy"}
# What a part takes along by itself. It is allowed only together with that part.
MT76 = {"kmod-mt76-core", "kmod-mt76-connac"}
BRINGS = {
    "kmod-mt7915e": MT76,
    "kmod-mt7996e": MT76,
    "kmod-backlight-pwm": {"kmod-backlight"},
    "kmod-drm-panel-mipi-dbi": {"kmod-drm-mipi-dbi", "kmod-drm-kms-helper", "kmod-drm-dma-helper", "kmod-drm-videomode", "kmod-backlight"},
    "mt7987-2p5g-phy-firmware": {"kmod-phy-mediatek-2p5g"},
}


def enabled(diffconfig: str) -> set[str]:
    return set(re.findall(r"^CONFIG_PACKAGE_([^=\s]+)=[ym]$", diffconfig, re.M))


def profile(makefile: str, device: str) -> set[str] | None:
    """The packages that OpenWrt adds for this router."""
    m = re.search(rf"^define Device/{re.escape(device)}\n(.*?)\nendef$", makefile, re.S | re.M)
    if m is None:
        return None
    names = re.search(r"DEVICE_PACKAGES := ((?:.*\\\n)*.*)", m[1])
    return {n for n in (names[1].replace("\\", " ").split() if names else []) if not n.startswith("-")}


def package_problems(router: dict, names: set[str], where: str) -> list[str]:
    allowed = set(router["hardware"]) | COMMON
    allowed |= {n for part in router["hardware"] for n in BRINGS.get(part, ())}
    out = [f"{n} is {where}, and milkflint/router.json does not have that part" for n in sorted(names) if HARDWARE.fullmatch(n) and n not in allowed]
    if not router["wifi"]:
        out += [f"{n} is {where}, and this router has no Wi-Fi" for n in sorted(names) if WIFI_PROGRAMS.fullmatch(n) and n not in COMMON]
    return out


def page_problems(router: dict, pages: list[str], needs: dict[str, str]) -> list[str]:
    """Pages in the built UI that need something the router does not have."""
    if not pages:
        return ["the built UI does not say which pages it has (htdocs/pages.json)"]
    lacks = {"wifi": not router["wifi"], "display": not router["screen"]}
    return [
        f"the page {page} needs {what}, which this router does not have"
        for page, text in sorted(needs.items())
        for what, missing in lacks.items()
        if missing and page in pages and re.search(rf"\b{what}: true", text)
    ]


def built_pages(www: Path) -> list[str]:
    file = www / "pages.json"
    return json.loads(file.read_text()) if file.is_file() else []


def port_problems(router: dict, name: str, text: str) -> list[str]:
    """The port that code takes when the settings do not say one."""
    found = re.findall(r"(?:'device'\)|\?\.device|l3_device) \?\? '(\w+)'|\? dev : '(\w+)'", text)
    return [f"{name} falls back to the port {p}, and the internet of this router is on {router['wan']}" for p in {a or b for a, b in found} if p != router["wan"]]


def name_problems(router: dict, name: str, text: str) -> list[str]:
    return [f"{name} names the image {d}, which is another router" for d in sorted(set(re.findall(r"glinet_gl-[a-z0-9]+(?:-airoha)?", text)) - set(router["devices"]))]


def source(root: Path = ROOT) -> list[str]:
    router = json.loads((root / "milkflint/router.json").read_text())
    out: list[str] = []
    diffconfig = (root / "milkflint/diffconfig").read_text()
    asked = enabled(diffconfig)
    built = set(re.findall(r"^CONFIG_TARGET_.*?DEVICE_\w*?(glinet_\S+?)=y$", diffconfig, re.M))
    if built != set(router["devices"]):
        out.append(f"diffconfig builds {sorted(built)}, and milkflint/router.json has {router['devices']}")
    makefile = (root / "target/linux/mediatek/image/filogic.mk").read_text()
    for device in router["devices"]:
        extra = profile(makefile, device)
        if extra is None:
            out.append(f"OpenWrt has no {device}")
        else:
            asked |= extra
    out += package_problems(router, asked, "in the firmware")
    out += [f"{n} is in milkflint/router.json, and the firmware does not have it" for n in router["hardware"] if n not in asked]

    for board in router["devices"]:
        file = root / FILES / "boards" / (board.replace("_", ",", 1) + ".json")
        if not file.is_file():
            out.append(f"{file.name} is missing in {FILES}/boards")
            continue
        ports = [p["device"] for p in json.loads(file.read_text())["ports"]]
        if sorted(ports) != sorted(router["ports"]):
            out.append(f"{file.name} has the ports {ports}, and milkflint/router.json has {router['ports']}")

    needs = {f.parent.name: f.read_text() for f in (root / UI).glob("*/feature.ts")}
    out += page_problems(router, built_pages(root / "package/milkflint/milkflint-ui/htdocs"), needs)
    if not router["screen"]:
        out += [f"{p} is there, and this router has no screen" for p in (f"{UI}/lcd-setup", f"{FILES}/features/lcd-setup") if (root / p).exists()]
    if router["wifi"] and not router["mlo"] and (root / UI / "wifi/mlo-card.tsx").exists():
        out.append("the Multi-Link card is there, and this router has no Multi-Link")
    if not router["fan_steps"] and "FanCard" in (root / UI / "tuning/page.tsx").read_text():
        out.append("the fan card is there, and it does not know the temperatures of this router")

    code = [f for d in (root / "milkflint/ui/src", root / FILES) for f in d.rglob("*") if f.is_file() and f.suffix in ("", ".ts", ".tsx", ".uc", ".sh") and "htdocs" not in f.parts]
    for file in code:
        out += port_problems(router, str(file.relative_to(root)), file.read_text(errors="replace"))
    for name in ("milkflint/diffconfig", ".github/workflows/build-firmware.yml", ".github/workflows/build-openwrt.yml"):
        out += name_problems(router, name, (root / name).read_text())
    return out


def image(rootfs: Path, bins: list[Path], root: Path = ROOT) -> list[str]:
    router = json.loads((root / "milkflint/router.json").read_text())
    installed = set(re.findall(r"^P:(\S+)$", (rootfs / "lib/apk/db/installed").read_text(errors="replace"), re.M))
    out = package_problems(router, installed, "in the image")
    for bin in bins:
        out += name_problems(router, f"the file {bin.name}", bin.name)
    for device in router["devices"]:
        if not any(re.search(rf"{re.escape(device)}-squashfs-sysupgrade", b.name) for b in bins):
            out.append(f"no sysupgrade image of {device}")
    needs = {f.parent.name: f.read_text() for f in (root / UI).glob("*/feature.ts")}
    out += page_problems(router, built_pages(rootfs / "www/milkflint"), needs)
    own = {d.replace("_", ",", 1) + ".json" for d in router["devices"]}
    have = {f.name for f in (rootfs / "usr/share/milkflint/boards").glob("*.json")}
    out += [f"the image does not have the ports of {n}" for n in sorted(own - have)]
    return out


def self_test() -> int:
    small = {"devices": ["glinet_gl-a"], "wan": "eth0", "ports": ["eth0"], "wifi": [], "screen": False, "mlo": False, "fan_steps": False, "hardware": ["kmod-phy-a"]}
    big = {**small, "wifi": ["2g"], "screen": True}
    lcd, wifi = "needs: { display: true },", "needs: { wifi: true },"
    all = ["lcd", "wifi", "home"]
    cases = {
        "another chip": len(package_problems(big, {"kmod-mt7915e", "curl"}, "x")) == 1,
        "its own chip": not package_problems(big, {"kmod-phy-a", "wpad-mbedtls"}, "x"),
        "what a part brings": not package_problems({**big, "hardware": ["kmod-mt7915e"]}, {"kmod-mt7915e", "kmod-mt76-core", "kmod-leds-gpio"}, "x"),
        "the same without the part": len(package_problems(small, {"kmod-mt76-core", "kmod-backlight"}, "x")) == 2,
        "firmware of a chip": len(package_problems(big, {"mt7986-wo-firmware", "rtl8261c-firmware"}, "x")) == 2,
        "Wi-Fi without Wi-Fi": len(package_problems(small, {"wpad-mbedtls", "usteer"}, "x")) == 2,
        "page without the part": len(page_problems(small, all, {"lcd": lcd, "wifi": wifi, "home": ""})) == 2,
        "page with the part": not page_problems(big, all, {"lcd": lcd, "wifi": wifi}),
        "page not in the build": not page_problems(small, ["home"], {"lcd": lcd}),
        "no list of pages": len(page_problems(small, [], {})) == 1,
        "wrong port": len(port_problems(small, "f", "str(wan, 'device') ?? 'wan'")) == 1,
        "wrong port in a script": len(port_problems(small, "f", "return ok ? dev : 'eth1';")) == 1,
        "right port": not port_problems(small, "f", "str(wan, 'device') ?? 'eth0'; z?.name ?? 'wan'"),
        "another router": len(name_problems(small, "f", "x-glinet_gl-b-squashfs")) == 1,
        "this router": not name_problems(small, "f", "x-glinet_gl-a-squashfs"),
        "profile": profile("define Device/a\n  DEVICE_PACKAGES := x \\\n\ty -z\nendef\n", "a") == {"x", "y"},
    }
    bad = [name for name, ok in cases.items() if not ok]
    print(f"check-router: self-test {'missed ' + ', '.join(bad) if bad else 'ok'}")
    return 1 if bad else 0


def main() -> int:
    args = sys.argv[1:]
    if args == ["--self-test"]:
        return self_test()
    if args and (args[0] != "image" or len(args) < 3):
        print(__doc__)
        return 2
    found = image(Path(args[1]), [Path(a) for a in args[2:]]) if args else source()
    for line in found:
        print(f"::error::{line}")
    if not found:
        print("check-router: ok")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
