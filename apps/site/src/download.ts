import { version } from "../../../package.json";

export { version };
export const repo = "https://github.com/TobeyTG/turnier-tt";

const release = `${repo}/releases/download/v${version}`;
const file = (name: string) => `${release}/TurnierTT${name}`;

/** The installers `.github/workflows/release.yml` attaches to every release, the usual choice first. */
export const systems = [
  {
    id: "windows",
    name: "Windows",
    files: [
      { label: "Installer", type: ".exe", href: file(`_${version}_x64-setup.exe`) },
      { label: "MSI-Paket", type: ".msi", href: file(`_${version}_x64_en-US.msi`) },
    ],
  },
  {
    id: "macos",
    name: "macOS",
    files: [
      { label: "Apple-Chip", type: ".dmg", href: file(`_${version}_aarch64.dmg`) },
      { label: "Intel", type: ".dmg", href: file(`_${version}_x64.dmg`) },
    ],
  },
  {
    id: "linux",
    name: "Linux",
    files: [
      { label: "Debian, Ubuntu", type: ".deb", href: file(`_${version}_amd64.deb`) },
      { label: "Fedora, openSUSE", type: ".rpm", href: file(`-${version}-1.x86_64.rpm`) },
      { label: "AppImage", type: ".AppImage", href: file(`_${version}_amd64.AppImage`) },
    ],
  },
];
export const windowsInstaller = systems[0].files[0].href;
export const checksums = `${release}/SHA256SUMS.txt`;
