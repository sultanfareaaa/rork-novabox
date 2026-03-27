# NovaBox Shared Files Fix - Summary

## Problem
When users opened shared links via deep link `novabox://share/{fileId}`, they saw "File not found" even though the file existed. This happened because:
1. The app had two duplicate screens (`share/[fileId].tsx` and `shared-file/[fileId].tsx`)
2. The `share/[fileId].tsx` screen was fetching files from AsyncStorage only (local cache) with owner filtering
3. Supabase RLS policies blocked SELECT queries for files not owned by the current user

## Solution Implemented

### 1. Updated `app/share/[fileId].tsx`
- **Changed**: Now fetches files directly from Supabase using `fetchSharedFileFromSupabase()`
- **No owner filtering**: Uses the file ID only, allowing any user to view shared files
- **Handles deleted files**: Shows "File not found" if `is_deleted = true`
- **Added Download/Open button**: Users can download or open files in external apps
- **Updated comments**: Clearly documents this is for public sharing without owner checks

### 2. Updated `app/_layout.tsx`
- **Changed deep link routing**: `novabox://share/{fileId}` now routes to `/share/[fileId]`
- **Removed duplicate screen**: Deleted the `shared-file/[fileId]` Stack.Screen registration
- **Updated comment**: Clarifies that this screen has no owner check

### 3. Deleted `app/shared-file/[fileId].tsx`
- **Reason**: This was a duplicate screen with the same functionality
- **Result**: Single source of truth for shared file viewing

### 4. Created RLS Policy Update SQL
- **File**: `supabase_shared_files_rls_update.sql`
- **Action Required**: You must run this SQL in your Supabase SQL Editor
- **What it does**:
  - Keeps owner-only policy: "Users can view their own files" 
  - Adds public policy: "Anyone can view non-deleted files"
  - Result: Files can be viewed by anyone with the ID (share link), but only non-deleted files

## Action Required ⚠️

### Step 1: Update Supabase RLS Policies (CRITICAL)
The app changes are complete, but **Supabase RLS policies must be updated** for sharing to work:

1. Open your Supabase project dashboard
2. Go to the SQL Editor
3. Open the file `supabase_shared_files_rls_update.sql`
4. Copy the SQL code
5. Paste it into the Supabase SQL Editor
6. Click "Run" to execute

**Without this step, shared links will still show "File not found" for non-owners.**

### Step 2: Test the Flow
After updating the RLS policies:

1. **User A** (file owner):
   - Upload a file in the NovaBox app
   - Tap the Share button on the file
   - Copy the share link (format: `https://nova1box.com/share?id={fileId}`)

2. **User B** (recipient):
   - Open the link in a browser → lands on nova1box.com share page
   - Tap "Open in NovaBox" button
   - App opens with deep link `novabox://share/{fileId}`
   - **Expected Result**: File loads and shows the preview (video player, image viewer, or file info)
   - **NOT Expected**: "File not found" screen

3. **Test deleted files**:
   - User A moves a file to trash
   - User B tries to open the share link
   - **Expected Result**: "File not found" screen (correct behavior)

## How It Works Now

### Deep Link Flow
```
1. User shares file
   ↓
2. Share link created: https://nova1box.com/share?id={fileId}
   ↓
3. Recipient opens link in browser
   ↓
4. Landing page shows file info + "Open in NovaBox" button
   ↓
5. Button opens deep link: novabox://share/{fileId}
   ↓
6. App receives deep link (app/_layout.tsx handleDeepLink)
   ↓
7. Routes to /share/[fileId] screen
   ↓
8. Screen calls fetchSharedFileFromSupabase(fileId)
   ↓
9. Supabase query: SELECT * FROM files WHERE id = fileId (no owner filter)
   ↓
10. RLS allows SELECT because "Anyone can view non-deleted files" policy
   ↓
11. File data returned, mapped to FileItem
   ↓
12. Screen renders video player / image viewer / file info
```

### Security Considerations
- ✅ **Good**: Anyone with a share link can view non-deleted files
- ✅ **Good**: Deleted files are NOT accessible via share links
- ✅ **Good**: Only file owners can upload, rename, delete, or modify files
- ✅ **Good**: The actual file data is stored in Supabase Storage, which has its own security policies
- ⚠️ **Note**: File IDs are UUIDs, making them hard to guess, but not impossible
- ⚠️ **Optional Enhancement**: In the future, you could add a separate `shares` table with:
  - Expiring share links
  - Password-protected shares
  - View count tracking
  - Revocable share links

## Files Changed
1. ✅ `app/share/[fileId].tsx` - Updated to fetch files without owner check
2. ✅ `app/_layout.tsx` - Updated deep link routing
3. ❌ `app/shared-file/[fileId].tsx` - Deleted (duplicate)
4. 📄 `supabase_shared_files_rls_update.sql` - Created (you need to run this)
5. 📄 `SHARED_FILES_FIX_SUMMARY.md` - This file

## Troubleshooting

### Issue: Still seeing "File not found"
**Solution**: Make sure you ran the SQL migration in Supabase SQL Editor. RLS policies must be updated.

### Issue: "Error fetching shared file from Supabase"
**Check**:
1. Supabase URL and anon key are correct in `lib/supabaseClient.ts`
2. The `files` table exists in your Supabase database
3. RLS policies were successfully applied (check Supabase → Table Editor → files → RLS policies)

### Issue: Can see deleted files via share link
**Check**: 
- Make sure the `is_deleted` column exists in the `files` table
- Verify the RLS policy uses `is_deleted = false` condition
- Check that soft delete is working (files table row should have `is_deleted = true` when moved to trash)

### Issue: Files load but video/image doesn't play
**Check**:
- Supabase Storage bucket policies allow public READ access
- File URLs are valid (check `publicUrl` in console logs)
- File mime types are correct in the database

## Next Steps (Optional Enhancements)

### 1. Create a `shares` table
```sql
CREATE TABLE shares (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_id uuid NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz,
  password_hash text,
  view_count integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Then update the share flow to:
- Create a `share` record when user taps Share
- Use `share.id` in the URL instead of `file.id`
- Check expiration and password in the viewer screen
- Track view counts

### 2. Add share analytics
- Track when files are shared
- Count how many times a file is viewed via share link
- Show sharing history to file owners

### 3. Add share permissions
- View-only (current behavior)
- Download allowed/blocked
- Expiration dates
- Password protection

---

**Status**: ✅ Code changes complete | ⚠️ SQL migration required
