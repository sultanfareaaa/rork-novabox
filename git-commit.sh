#!/bin/bash
set -e

echo "Committing banner ad fixes..."
git add -A
git commit -m "Fix banner ad: move to Home above Storage Analysis, prevent remount, hide for Premium users

- Move banner from bottom to Home screen above Storage Analysis card
- Add Premium check to hide banner for Premium users
- Reserve fixed minHeight (50px) to prevent layout jumps
- Keep tabs mounted with lazy: false to prevent banner remount
- Banner now stable when switching tabs (no flicker/reload)"

echo "Pushing to main..."
git push origin main

echo "✅ Done! Banner ad is now stable on Home screen."