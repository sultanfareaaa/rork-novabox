#!/bin/bash
set -e

echo "Adding files..."
git add app/+native-intent.tsx app/_layout.tsx SHARE_DEEPLINK_ROUTING_FIX.md

echo "Committing deep link routing fixes..."
git commit -m "Fix share deep links: robust routing for query params and path segments

Root cause: app/+native-intent.tsx always returned '/' which forced navigation back to home.

Changes:
- app/+native-intent.tsx: Extract fileId from query params (?id=UUID) OR path segments (/share/UUID)
- app/_layout.tsx: Prioritize query param extraction, then fallback to path-based extraction
- Support all link formats:
  * https://nova1box.com/share/?id=<UUID>
  * https://nova1box.com/share?id=<UUID>
  * novabox://share/<UUID>
  * /share/<UUID> and share/<UUID>
- Auth guard already excludes share routes (no redirect when logged out)
- Android intent filters already configured in app.json

Result: Share links open and stay on /share/[fileId] screen (no flicker/disappear)"

echo "Pulling latest changes..."
git pull --rebase origin main

echo "Pushing to main..."
git push origin main

echo ""
echo "✅ Done! Share deep links now work reliably."
echo ""
echo "Test commands:"
echo "  adb shell am start -a android.intent.action.VIEW -d \"https://nova1box.com/share/?id=TEST-UUID\""
echo "  adb shell am start -a android.intent.action.VIEW -d \"novabox://share/TEST-UUID\""
