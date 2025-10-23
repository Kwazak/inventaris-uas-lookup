#!/bin/bash

echo "========================================"
echo "Starting Backend with Auto-Reload"
echo "========================================"
echo ""
echo "Backend akan otomatis restart setiap kali ada perubahan file di folder src/"
echo "Tekan Ctrl+C untuk menghentikan"
echo ""
echo "========================================"
echo ""

cd "$(dirname "$0")"
npm run dev
