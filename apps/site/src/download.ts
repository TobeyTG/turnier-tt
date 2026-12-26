import { version } from "../../../package.json";

export { version };
export const repo = "https://github.com/TobeyTG/turnier-tt";

const release = `${repo}/releases/download/v${version}`;
const file = (name: string) => `${release}/TurnierTT${name}`;

/** The installers `.github/workflows/release.yml` attaches to every release. */
export const files = {
  windows: [
    { label: "Installationsprogramm (.exe)", href: file(`_${version}_x64-setup.exe`) },
    { label: "Für die IT: MSI-Paket (.msi)", href: file(`_${version}_x64_en-US.msi`) },
  ],
  macos: [
    { label: "Apple-Chip, M1 und neuer (.dmg)", href: file(`_${version}_aarch64.dmg`) },
    { label: "Intel-Prozessor (.dmg)", href: file(`_${version}_x64.dmg`) },
  ],
  linux: [
    { label: "Ubuntu, Debian, Mint (.deb)", href: file(`_${version}_amd64.deb`) },
    { label: "Fedora, openSUSE (.rpm)", href: file(`-${version}-1.x86_64.rpm`) },
    { label: "Andere, ohne Installation (.AppImage)", href: file(`_${version}_amd64.AppImage`) },
  ],
};
export const checksums = `${release}/SHA256SUMS.txt`;
