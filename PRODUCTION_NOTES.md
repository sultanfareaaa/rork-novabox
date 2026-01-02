# NovaBox Production Configuration Guide

## Overview
This document provides essential information for maintaining and deploying the NovaBox application to production environments (App Store and Google Play).

---

## Versioning

### Current Version Strategy
- **Semantic Version**: `1.0.3`
- **Android versionCode**: `3`

### Version Files
1. **app.json** (Expo configuration)
   - `expo.version`: `"1.0.2"` ⚠️ **NEEDS UPDATE TO 1.0.3**
   - `expo.android.versionCode`: `3` ✅

2. **package.json** (Node.js package)
   - `version`: `"2.0.0"` ⚠️ **NEEDS UPDATE TO 1.0.3**

### ⚠️ CRITICAL: Version Inconsistency Detected
**Action Required**: Manually update the following files to use consistent versioning:

```json
// app.json - Line 5
"version": "1.0.3"  // Currently shows "1.0.2"

// package.json - Line 4
"version": "1.0.3"  // Currently shows "2.0.0"
```

### Version Increment Guidelines
When releasing a new version:
1. **Patch release** (bug fixes): Increment to 1.0.4, 1.0.5, etc.
2. **Minor release** (new features): Increment to 1.1.0, 1.2.0, etc.
3. **Major release** (breaking changes): Increment to 2.0.0, 3.0.0, etc.
4. **Always increment** `android.versionCode` by 1 for every Google Play release
5. Update BOTH `app.json` and `package.json` to keep them in sync

---

## Android Permissions

### Current Permissions Status

✅ **Safe Permissions** (currently in use):
- `INTERNET` - Network access
- `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_AUDIO` - Media access
- `USE_BIOMETRIC`, `USE_FINGERPRINT` - Vault authentication
- `CAMERA`, `RECORD_AUDIO` - Scanner feature
- `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE` - File management
- `RECEIVE_BOOT_COMPLETED` - Background notifications
- `SCHEDULE_EXACT_ALARM` - Scheduled features
- `READ_MEDIA_VISUAL_USER_SELECTED` - Photo picker
- `ACCESS_MEDIA_LOCATION` - Photo metadata

⚠️ **DANGEROUS PERMISSION FOUND**:
- `android.permission.REQUEST_INSTALL_PACKAGES` (Line 54 in app.json)
  - **Risk**: Google Play policy violation
  - **Action Required**: Remove this permission from app.json before submitting to Google Play
  - **Note**: NovaBox only stores APK files, it does NOT install them

### Removing Dangerous Permission
Edit `app.json` and remove line 54:
```json
// REMOVE THIS LINE:
"android.permission.REQUEST_INSTALL_PACKAGES"
```

---

## Supabase Configuration

### Client Configuration Location
**File**: `lib/supabaseClient.ts`

### Environment Variables (✅ Now Using)
The Supabase client now reads credentials from environment variables:
```typescript
const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
```

### Required Environment Variables
Ensure these are set in your environment:
- `SUPABASE_URL` - Your Supabase project URL
- `SUPABASE_ANON_KEY` - Your Supabase anonymous/public key

⚠️ **NEVER commit or expose**:
- Service role keys
- Database passwords
- Private API keys
- User credentials

### Centralized Configuration
All Supabase access is centralized through:
```typescript
import { supabase } from '@/lib/supabaseClient';
```

This ensures:
- Single source of truth for Supabase connection
- Consistent authentication configuration
- Proper AsyncStorage integration for session persistence

---

## Logging and Debug Output

### Production Logging Strategy
✅ **Keep These Logs** (critical for debugging):
- Error logs (`console.error`) for Supabase failures
- Error logs for file operations (upload, download, delete)
- Error logs for authentication issues
- Warning logs (`console.warn`) for non-critical failures

✅ **Cleaned Up** (removed excessive debug logs):
- Link-saver verbose upload logging
- Step-by-step progress logs
- "Starting", "Complete", "Success" status logs

### Remaining Console Output
The codebase still contains meaningful error logging in:
- `contexts/` - Auth, Audio, Theme, File contexts
- `repositories/` - FileRepository, ShareRepository, EarningsRepository
- `hooks/` - useFiles, useFilesSync
- `lib/` - downloadToDevice, offlineFilesStore, videoThumbnails
- `app/` screens - Critical error handling

These logs are **intentionally kept** for production debugging and error tracking.

---

## Known Technical Debt

### High Priority
1. **Version Inconsistency** ⚠️
   - Fix version mismatch between app.json (1.0.2) and package.json (2.0.0)
   - Target: Unified version 1.0.3

2. **Dangerous Permission** ⚠️
   - Remove REQUEST_INSTALL_PACKAGES from app.json
   - Risk: Google Play rejection

### Medium Priority
3. **Hardcoded URLs**
   - Link-saver screen has hardcoded SUPABASE_URL (line 28)
   - Should import from centralized config

4. **Console Log Cleanup**
   - Further reduce non-error console.log statements in:
     - archive-viewer.tsx (verbose ZIP extraction logs)
     - scanner.tsx (PDF generation step logs)
     - backup.tsx (photo backup step logs)
     - contexts/FileContext.tsx (demo file loading logs)

### Low Priority
5. **TypeScript Strictness**
   - Some `any` casts in FileSystem upload operations
   - Optional chaining could be improved in some areas

6. **Component Optimization**
   - Video thumbnail generation could be memoized
   - File list rendering could use React.memo() more extensively

---

## Pre-Release Checklist

### Before Every Release
- [ ] Update version in `app.json` to match semantic version
- [ ] Update version in `package.json` to match semantic version
- [ ] Increment `android.versionCode` in `app.json` by 1
- [ ] Verify REQUEST_INSTALL_PACKAGES permission is removed
- [ ] Verify SUPABASE_URL and SUPABASE_ANON_KEY environment variables are set
- [ ] Run `npm run lint` and fix any errors
- [ ] Test authentication flow (sign up, login, logout)
- [ ] Test file upload and download
- [ ] Test offline files
- [ ] Test sharing functionality
- [ ] Test video thumbnails display correctly
- [ ] Verify vault (biometric authentication) works
- [ ] Check that no service role keys are in the codebase

### Google Play Specific
- [ ] Ensure versionCode is higher than the last published version
- [ ] Verify no dangerous permissions are declared
- [ ] Test on both phones and tablets
- [ ] Review privacy policy link is working

### App Store Specific
- [ ] Verify bundle identifier matches: `app.sfa.novabox`
- [ ] Test on different iOS versions
- [ ] Verify iCloud storage integration works
- [ ] Review all permission usage descriptions

---

## Support and Maintenance

### Critical Files (Do Not Delete)
- `lib/supabaseClient.ts` - Database connection
- `contexts/AuthContext.tsx` - User authentication
- `hooks/useFiles.ts` - File management logic
- `repositories/*.ts` - Data access layer
- `lib/passwordHash.ts` - Share password security

### Configuration Files
- `app.json` - Expo/native configuration
- `package.json` - Dependencies and scripts
- `tsconfig.json` - TypeScript settings
- `eas.json` - Build configuration

### Database Schema
All Supabase table structures are defined in:
- `supabase_migration.sql`
- `supabase_add_folders.sql`
- `supabase_earnings_migration.sql`
- `supabase_shares_migration.sql`
- `supabase_shared_files_rls_update.sql`

---

## Emergency Contacts / Resources

### Documentation References
- Main README: `README.md`
- Migration Guide: `MIGRATION_GUIDE.md`
- Partner Program: `PARTNER_PROGRAM_GUIDE.md`
- Sharing Feature: `SHARING_FEATURE_GUIDE.md`
- Security Fixes: `SUPABASE_SECURITY_FIXES_SUMMARY.md`
- Password Security: `PASSWORD_HASH_SECURITY_UPGRADE.md`

### Recent Major Changes
- Video thumbnail support restored
- Password hashing implemented for shared links
- Supabase client moved to environment variables
- Removed excessive debug logging
- Offline files redesigned with proper sync

---

## Version History

| Version | versionCode | Date | Notes |
|---------|-------------|------|-------|
| 1.0.3 | 3 | TBD | Config cleanup, environment variables |
| 1.0.2 | 3 | Previous | Security fixes, password hashing |
| 1.0.x | 1-2 | Earlier | Initial releases |

---

**Last Updated**: 2025-12-20  
**Maintained By**: Development Team  
**Review Frequency**: Before each production release
