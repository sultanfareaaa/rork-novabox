# NovaBox App Configuration Update

Please manually update your `app.json` file with the following changes:

## Changes needed:

1. **Line 3**: Change the app name
   - From: `"name": "Terabox Mini – Cloud Storage",`
   - To: `"name": "NovaBox",`

2. **Line 4**: Change the slug
   - From: `"slug": "terabox-mini-cloud-storage",`
   - To: `"slug": "novabox",`

3. **Line 18**: Change the iOS bundle identifier
   - From: `"bundleIdentifier": "app.rork.terabox-mini-cloud-storage",`
   - To: `"bundleIdentifier": "app.rork.novabox",`

4. **Line 32**: Change the Android package name
   - From: `"package": "app.rork.terabox_mini_cloud_storage",`
   - To: `"package": "app.rork.novabox",`

## Full updated app.json:

```json
{
  "expo": {
    "name": "NovaBox",
    "slug": "novabox",
    "version": "2.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "rork-app",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "splash": {
      "image": "./assets/images/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "app.rork.novabox",
      "usesIcloudStorage": true,
      "infoPlist": {
        "UIBackgroundModes": [
          "audio"
        ],
        "NSMicrophoneUsageDescription": "Allow $(PRODUCT_NAME) to access your microphone"
      }
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#ffffff"
      },
      "package": "app.rork.novabox",
      "permissions": [
        "RECORD_AUDIO"
      ]
    },
    "web": {
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      [
        "expo-router",
        {
          "origin": "https://rork.com/"
        }
      ],
      "expo-font",
      "expo-web-browser",
      [
        "expo-document-picker",
        {
          "iCloudContainerEnvironment": "Production"
        }
      ],
      [
        "expo-av",
        {
          "microphonePermission": "Allow $(PRODUCT_NAME) to access your microphone"
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

After making these changes, the app will be fully rebranded to "NovaBox"!
