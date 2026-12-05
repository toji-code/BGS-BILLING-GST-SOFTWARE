#!/usr/bin/env bash
# BGS Billing Software — macOS & Linux 1-Line Quick Installer
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/toji-code/free-gst-billing-pos-drive-backup-multi-device-sync/main/scripts/install.sh | bash

set -euo pipefail

REPO="toji-code/free-gst-billing-pos-drive-backup-multi-device-sync"
RELEASES_PAGE="https://github.com/${REPO}/releases"
API_URL="https://api.github.com/repos/${REPO}/releases/latest"

echo ""
echo "====================================================="
echo "  BGS Billing & GST Software — Quick Installer"
echo "====================================================="

OS_NAME="$(uname -s)"
ARCH_RAW="$(uname -m)"

case "${ARCH_RAW}" in
  arm64|aarch64) ARCH="arm64" ;;
  x86_64|amd64)  ARCH="x64" ;;
  *)
    echo "Unsupported CPU architecture: ${ARCH_RAW}"
    echo "Please check manual downloads at: ${RELEASES_PAGE}"
    exit 1
    ;;
esac

if [[ "${OS_NAME}" != "Darwin" && "${OS_NAME}" != "Linux" ]]; then
  echo "This script supports macOS and Linux. On Windows, use PowerShell:"
  echo "  irm https://raw.githubusercontent.com/${REPO}/main/scripts/install.ps1 | iex"
  exit 1
fi

echo "Detected OS: ${OS_NAME} (${ARCH})"
echo "Fetching latest release metadata from GitHub (${REPO})..."

RELEASE_JSON="$(curl -fsSL -H "User-Agent: BGS-Billing-Installer" "${API_URL}" 2>/dev/null || true)"
if [[ -z "${RELEASE_JSON}" ]]; then
  echo ""
  echo "No published release found yet or GitHub API unreachable."
  echo "Visit the Releases page: ${RELEASES_PAGE}"
  exit 0
fi

TAG_NAME="$(printf '%s' "${RELEASE_JSON}" | grep -oE '"tag_name":[[:space:]]*"[^"]+"' | head -n1 | cut -d'"' -f4 || true)"
URLS="$(printf '%s' "${RELEASE_JSON}" | grep -oE '"browser_download_url":[[:space:]]*"[^"]+"' | cut -d'"' -f4 || true)"

if [[ -z "${URLS}" ]]; then
  echo ""
  echo "No release assets are attached yet (${TAG_NAME:-latest})."
  echo "Visit the Releases page: ${RELEASES_PAGE}"
  exit 0
fi

if [[ "${OS_NAME}" == "Darwin" ]]; then
  DOWNLOAD_URL=""
  if [[ "${ARCH}" == "arm64" ]]; then
    DOWNLOAD_URL="$(printf '%s\n' "${URLS}" | grep -iE '(arm64|aarch64|universal).*\.dmg$' | head -n1 || true)"
  else
    DOWNLOAD_URL="$(printf '%s\n' "${URLS}" | grep -iE '(x64|x86_64|universal).*\.dmg$' | head -n1 || true)"
  fi
  if [[ -z "${DOWNLOAD_URL}" ]]; then
    DOWNLOAD_URL="$(printf '%s\n' "${URLS}" | grep -iE '\.dmg$' | head -n1 || true)"
  fi

  if [[ -z "${DOWNLOAD_URL}" ]]; then
    echo "No macOS (.dmg) asset found for ${TAG_NAME:-latest}."
    echo "Download manually from: ${RELEASES_PAGE}"
    exit 0
  fi

  mkdir -p "${HOME}/Downloads"
  DMG_NAME="$(basename "${DOWNLOAD_URL}")"
  DEST="${HOME}/Downloads/${DMG_NAME}"
  echo "Downloading ${TAG_NAME:-latest} (${DMG_NAME})..."
  curl -fL --progress-bar "${DOWNLOAD_URL}" -o "${DEST}"
  echo "Mounting disk image: ${DEST}"
  open "${DEST}"
  echo ""
  echo "Done! Drag 'BGS Billing & GST Software' into your Applications folder."
  exit 0
fi

# Linux AppImage installation
DOWNLOAD_URL="$(printf '%s\n' "${URLS}" | grep -iE '\.AppImage$' | head -n1 || true)"
if [[ -z "${DOWNLOAD_URL}" ]]; then
  echo "No Linux (.AppImage) asset found for ${TAG_NAME:-latest}."
  echo "Download manually from: ${RELEASES_PAGE}"
  exit 0
fi

APP_DIR="${HOME}/Applications"
DESKTOP_DIR="${HOME}/.local/share/applications"
APPIMAGE_PATH="${APP_DIR}/BGS-Billing-Software.AppImage"
DESKTOP_FILE="${DESKTOP_DIR}/bgs-billing.desktop"

mkdir -p "${APP_DIR}" "${DESKTOP_DIR}"
echo "Downloading ${TAG_NAME:-latest} to ${APPIMAGE_PATH}..."
curl -fL --progress-bar "${DOWNLOAD_URL}" -o "${APPIMAGE_PATH}"
chmod +x "${APPIMAGE_PATH}"

cat > "${DESKTOP_FILE}" <<EOF
[Desktop Entry]
Name=BGS Billing & GST Software
Comment=Offline-First GST Billing, POS, Inventory & Double-Entry Accounting
Exec="${APPIMAGE_PATH}" --no-sandbox %U
Terminal=false
Type=Application
Categories=Office;Finance;
StartupWMClass=BGS Billing & GST Software
EOF

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "${DESKTOP_DIR}" >/dev/null 2>&1 || true
fi

echo ""
echo "Installed BGS Billing & GST Software cleanly!"
echo "  Binary:        ${APPIMAGE_PATH}"
echo "  Desktop Entry: ${DESKTOP_FILE}"
echo "Run from your app launcher or execute: \"${APPIMAGE_PATH}\""
echo ""
