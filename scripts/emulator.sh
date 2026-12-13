#!/usr/bin/env bash
# Start the Android emulator on the NVIDIA GPU (hybrid AMD + NVIDIA laptop,
# Wayland). Without the PRIME offload variables the emulator renders on the
# AMD iGPU. Usage: scripts/emulator.sh [avd-name]
# Altio_API_36 uses the standard 4 KB page image. The old Medium_Phone_API_36.0 AVD runs the 16 KB page-size
# test image, where Android System WebView (used by Privy) crashes the app about a minute after launch.
set -euo pipefail
AVD="${1:-Altio_API_36}"
export __NV_PRIME_RENDER_OFFLOAD=1
export __GLX_VENDOR_LIBRARY_NAME=nvidia
export __VK_LAYER_NV_optimus=NVIDIA_only
export __EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/10_nvidia.json
exec "${ANDROID_HOME:-$HOME/Android/Sdk}/emulator/emulator" -avd "$AVD" -gpu host -no-boot-anim
