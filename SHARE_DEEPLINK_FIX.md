# Share Deep Link Fix

## Changes Made

### 1. Fixed app/+native-intent.tsx
- Updated `redirectSystemPath` to properly parse share links
- Supports both path-based (`/share/<uuid>`) and query-based (`/share?id=<uuid>`) formats
- Returns correct internal route instead of forcing `/`

### 2. Enhanced app/_layout.tsx deep link handler
- Improved parsing to handle both URL formats:
  - `https://nova1box.com/share/?id=<UUID>`
  - `novabox://share/<UUID>`
  - `https://www.nova1box.com/share/?id=<UUID>`
- Extracts fileId from both path segments and query parameters
- No longer forces redirect to home after navigating to share screen

### 3. Android Intent Filters (MANUAL STEP REQUIRED)

**You must manually add this to app.json** because the file cannot be auto-edited:

In `app.json`, add the `intentFilters` property to `expo.android`:

```json
{
  "expo": {
    "android": {
      "adaptiveIcon": { ... },
      "package": "app.sfa.novabox",
      "googleServicesFile": "./google-services.json",
      "permissions": [ ... ],
      "versionCode": 3,
      "intentFilters": [
        {
          "action": "VIEW",
          "autoVerify": true,
          "data": [
            {
              "scheme": "https",
              "host": "nova1box.com",
              "pathPrefix": "/share"
            },
            {
              "scheme": "https",
              "host": "www.nova1box.com",
              "pathPrefix": "/share"
            }
          ],
          "category": ["BROWSABLE", "DEFAULT"]
        }
      ]
    }
  }
}
```

## Testing Instructions

### On Android Device:

1. **Test web share link with query parameter:**
```bash
adb shell am start -a android.intent.action.VIEW -d "https://nova1box.com/share/?id=12345678-1234-1234-1234-123456789abc"
```

2. **Test custom scheme:**
```bash
adb shell am start -a android.intent.action.VIEW -d "novabox://share/12345678-1234-1234-1234-123456789abc"
```

3. **Test www variant:**
```bash
adb shell am start -a android.intent.action.VIEW -d "https://www.nova1box.com/share/?id=12345678-1234-1234-1234-123456789abc"
```

### Expected Behavior:
- App opens directly to the share screen (`/share/[fileId]`)
- Screen stays visible (no flash/flicker back to home)
- Console logs show:
  ```
  [Native Intent] Received path: ...
  [Native Intent] Extracted share fileId: <uuid>
  Deep link received: ...
  Navigating to shared file (no owner check): <uuid>
  ```

### On iOS:

Test using Safari or a test app that opens universal links:
```
https://nova1box.com/share/?id=<TEST_UUID>
```

## Notes

- Share routes are excluded from auth guard (line 155 in app/_layout.tsx)
- "Save to My NovaBox" button on share screen still requires login
- Deep links work even when app is closed or in background
