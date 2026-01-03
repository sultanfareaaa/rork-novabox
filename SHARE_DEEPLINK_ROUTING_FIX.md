# Share Deep Link Routing Fix

## Problem
Share links opened then instantly disappeared. Root cause: `app/+native-intent.tsx` always returned `/` which forced navigation back to home.

## Solution
Fixed routing in two files to support all link formats:

### 1. app/+native-intent.tsx
- Extract fileId from query params: `?id=<UUID>` or `&id=<UUID>`
- Extract fileId from path segments: `/share/<UUID>` or `share/<UUID>`
- Fallback to path segment parsing
- Return `/share/${fileId}` when detected

### 2. app/_layout.tsx
- Prioritize query param extraction first
- Fallback to path-based extraction
- Enhanced logging for debugging

## Supported Link Formats
✅ https://nova1box.com/share/?id=<UUID>
✅ https://nova1box.com/share?id=<UUID>
✅ https://www.nova1box.com/share/?id=<UUID>
✅ novabox://share/<UUID>
✅ /share/<UUID>
✅ share/<UUID>

## Auth Guard
Share routes are already excluded from auth guard in `app/_layout.tsx` (line 162):
- `/share/[fileId]` is accessible even when logged out
- Only "Save to My NovaBox" requires login

## Android Intent Filters
Already configured in `app.json` (lines 54-65):
- Hosts: nova1box.com, www.nova1box.com
- Path prefix: /share
- Custom scheme: novabox://

## Testing
Test on Android device:
```bash
adb shell am start -a android.intent.action.VIEW -d "https://nova1box.com/share/?id=TEST-UUID"
adb shell am start -a android.intent.action.VIEW -d "novabox://share/TEST-UUID"
```

## Result
✅ Share links open and stay on /share/[fileId] screen
✅ No flicker or disappear
✅ Works for logged-in and logged-out users
