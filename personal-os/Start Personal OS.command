#!/bin/bash
# Double-click this file on a Mac to start KIHL Personal OS.
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "  Node.js is not installed. Get the LTS version from https://nodejs.org, install it, then double-click this file again."
  echo ""
  read -n 1 -s -r -p "  Press any key to close."
  exit 1
fi
npm start
