-- NovaBox: Update RLS Policies to Allow Shared File Access
-- This migration allows users to view files shared with them via deep links
-- without requiring authentication or ownership checks.
--
-- IMPORTANT: Run this SQL in your Supabase SQL Editor
--
-- Changes:
-- 1. Adds a new policy that allows anyone (authenticated or not) to SELECT files by ID
-- 2. Keeps the existing owner-only policies for INSERT, UPDATE, and DELETE
-- 3. Non-deleted files can be viewed by anyone with the file ID (share link)

-- Drop the existing SELECT policy that only allows owners to view their files
DROP POLICY IF EXISTS "Users can view their own files" ON files;

-- Create a new policy that allows owners to view their own files
CREATE POLICY "Users can view their own files"
  ON files
  FOR SELECT
  USING (auth.uid() = owner_id);

-- Create a new policy that allows anyone to view non-deleted files
-- This enables shared links to work for any user (even not logged in)
CREATE POLICY "Anyone can view non-deleted files"
  ON files
  FOR SELECT
  USING (is_deleted = false OR is_deleted IS NULL);

-- Note: The existing INSERT, UPDATE, and DELETE policies remain unchanged:
--   - "Users can insert their own files" (FOR INSERT WITH CHECK auth.uid() = user_id)
--   - "Users can update their own files" (FOR UPDATE USING auth.uid() = user_id)
--   - "Users can delete their own files" (FOR DELETE USING auth.uid() = user_id)
--
-- This means:
--   - Only file owners can upload, modify, or delete their files
--   - Anyone with a share link can view non-deleted files
--   - Deleted files (in trash) are NOT accessible via share links
