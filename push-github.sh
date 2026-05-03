#!/bin/sh
# GitHub'a gönder: çift tıklama veya: sh push-github.sh
set -e
cd "$(dirname "$0")"
echo "Klasör: $(pwd)"
echo "Push başlıyor (şifre sorarsa: kullanıcı bata1905, şifre = GitHub token)..."
git push -u origin main
echo "Bitti."
