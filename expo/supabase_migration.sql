-- NovaBox Database Migration
-- This migration updates the files table schema to fix UUID and storage key issues

-- Drop existing files table (WARNING: This will delete all existing data!)
-- If you want to preserve data, you'll need to migrate it manually
DROP TABLE IF EXISTS files CASCADE;

-- Create the new files table with the correct schema
CREATE TABLE files (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket text NOT NULL DEFAULT 'novabox-files',
  storage_key text NOT NULL,
  display_name text NOT NULL,
  mime_type text,
  size_bytes bigint,
  type text NOT NULL,
  thumbnail_url text,
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT unique_storage_key UNIQUE (bucket, storage_key)
);

-- Create indexes for better query performance
CREATE INDEX idx_files_user_id ON files(user_id);
CREATE INDEX idx_files_is_deleted ON files(is_deleted);
CREATE INDEX idx_files_created_at ON files(created_at DESC);
CREATE INDEX idx_files_type ON files(type);

-- Enable Row Level Security
ALTER TABLE files ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own files" ON files;
DROP POLICY IF EXISTS "Users can insert their own files" ON files;
DROP POLICY IF EXISTS "Users can update their own files" ON files;
DROP POLICY IF EXISTS "Users can delete their own files" ON files;

-- Create RLS policies
CREATE POLICY "Users can view their own files"
  ON files
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own files"
  ON files
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own files"
  ON files
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own files"
  ON files
  FOR DELETE
  USING (auth.uid() = user_id);

-- Add comments to document the schema
COMMENT ON TABLE files IS 'Stores metadata for user files in NovaBox cloud storage';
COMMENT ON COLUMN files.id IS 'UUID primary key, auto-generated';
COMMENT ON COLUMN files.user_id IS 'UUID of the user who owns this file (references auth.users)';
COMMENT ON COLUMN files.bucket IS 'Supabase Storage bucket name where the file is stored';
COMMENT ON COLUMN files.storage_key IS 'Storage object key in the format: {user_id}/{timestamp}_{sanitized_filename}';
COMMENT ON COLUMN files.display_name IS 'Human-readable name shown in the UI';
COMMENT ON COLUMN files.mime_type IS 'MIME type of the file';
COMMENT ON COLUMN files.size_bytes IS 'File size in bytes';
COMMENT ON COLUMN files.type IS 'File category: video, image, document, or other';
COMMENT ON COLUMN files.thumbnail_url IS 'Public URL of the thumbnail image (for images and videos)';
COMMENT ON COLUMN files.is_deleted IS 'Soft delete flag - true means file is in trash';
COMMENT ON COLUMN files.created_at IS 'Timestamp when the file was uploaded';
