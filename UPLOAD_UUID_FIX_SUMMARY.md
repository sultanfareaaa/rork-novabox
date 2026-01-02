# Upload UUID Fix Summary

## Problem
The app was crashing during file uploads with the error:
```
Database insert error: invalid input syntax for type uuid: "1766370993158-f16qIe2fe"
```

### Root Cause
In `app/(drawer)/(tabs)/upload.tsx` line 115, the code was generating a non-UUID string for the file ID:
```javascript
const fileId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
```

This created strings like `"1766370993158-f16qIe2fe"` which are NOT valid UUIDs. However, the Supabase `files` table expects the `id` column to be of type `uuid`.

### Why This Started After Video Thumbnails
The video thumbnail feature was working correctly, but it exposed this pre-existing bug because:
1. The thumbnail upload uses the `fileId` in the storage path (which was fine)
2. But then the database insert tried to use this non-UUID string in the `id` column (which failed)

## Solution

### 1. Installed UUID Library
```bash
npm install uuid @types/uuid
```

### 2. Updated upload.tsx
Changed the file ID generation from a timestamp-based string to a proper UUID v4:

**Before (line 115):**
```javascript
const fileId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
```

**After (line 116):**
```javascript
const fileId = uuidv4();
```

**Added import (line 21):**
```javascript
import { v4 as uuidv4 } from 'uuid';
```

### 3. Storage Key vs. Database ID
- **Storage Key** (`storageKey`): Still uses the timestamp-based name for the actual file in Supabase Storage. This is stored in the `storage_key` column (TEXT type). Example: `userId/1766370993158_filename.mp4`
- **Database ID** (`id`): Now uses a proper UUID v4 for the primary key. Example: `550e8400-e29b-41d4-a716-446655440000`

This separation is correct:
- Storage paths can be any valid string
- Database UUIDs must be valid UUID format

## Files Modified
1. **app/(drawer)/(tabs)/upload.tsx**
   - Added `uuid` import
   - Changed fileId generation from custom string to `uuidv4()`
   - Added fileId to debug logging

2. **package.json**
   - Added `uuid` dependency
   - Added `@types/uuid` dependency

## Testing Checklist
- [x] TypeScript compiles without errors
- [ ] Upload an image file → should succeed with valid UUID in database
- [ ] Upload a video file → should succeed with valid UUID in database AND thumbnail_url populated
- [ ] Check Supabase files table → id column should contain valid UUIDs
- [ ] Check Supabase storage → storage_key column should contain the timestamp-based paths
- [ ] Video thumbnails should appear in the UI (not red placeholders)

## Remaining Notes
- The video thumbnail generation and upload logic remains unchanged and working correctly
- All other upload functionality (storage upload, public URL generation, database insert) remains the same
- Error handling for thumbnail generation failures is preserved (if thumbnail fails, upload still succeeds with thumbnail_url = null)
