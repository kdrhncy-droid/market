#!/bin/bash
echo "🏪 Bizim Market - Online Bağlantı Başlatılıyor..."
echo ""
echo "1. Sunucu başlatılıyor..."
npm run dev &
SERVER_PID=$!
sleep 5
echo ""
echo "2. Tunnel açılıyor..."
echo ""
npx localtunnel --port 3000
kill $SERVER_PID
