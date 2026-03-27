-- NovaBox: Add folder support
-- Run this SQL in the Supabase SQL Editor
-- This migration adds a folders table and updates the files table to support folder organization

-- 1) Create folders table
CREATE TABLE IF NOT EXISTS folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2) Enable Row Level Security on folders table
ALTER TABLE folders ENABLE ROW LEVEL SECURITY;

-- 3) Create RLS policies for folders
-- Policy: Users can only see their own folders
CREATE POLICY "Users can view their own folders"
  ON folders FOR SELECT
  USING (auth.uid() = owner_id);

-- Policy: Users can only insert their own folders
CREATE POLICY "Users can create their own folders"
  ON folders FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

-- Policy: Users can only update their own folders
CREATE POLICY "Users can update their own folders"
  ON folders FOR UPDATE
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Policy: Users can only delete their own folders
CREATE POLICY "Users can delete their own folders"
  ON folders FOR DELETE
  USING (auth.uid() = owner_id);

-- 4) Add folder_id column to files table
-- This column is nullable so existing files remain in the root
ALTER TABLE files
ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES folders(id) ON DELETE SET NULL;

-- 5) Add index on files.folder_id for better query performance
CREATE INDEX IF NOT EXISTS idx_files_folder_id ON files(folder_id);

-- 6) Add index on folders.owner_id for better query performance
CREATE INDEX IF NOT EXISTS idx_folders_owner_id ON folders(owner_id);

-- Notes:
-- - All existing files will have folder_id = NULL (they stay in the root)
-- - When a folder is deleted, files in that folder will have folder_id set to NULL automatically (ON DELETE SET NULL)
-- - The RLS policies ensure users can only manage their own folders
