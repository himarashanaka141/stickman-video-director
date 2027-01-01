#!/bin/bash
# Installs what the toolkit needs. Chromium with Playwright and ffmpeg must already be there (they are in Claude cloud sessions).
set -e
cd "$(dirname "$0")"
npm install --no-audit --no-fund
pip install -q numpy scipy pillow faster-whisper
command -v ffmpeg >/dev/null || { echo "ffmpeg is missing"; exit 1; }
echo "ready: try  node render/still.mjs demo work/look \"60,300,600\""
