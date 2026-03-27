-- Create shares table for premium link sharing feature
-- Run this SQL in your Supabase SQL Editor to enable the sharing functionality

CREATE TABLE IF NOT EXISTS shares (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  share_code VARCHAR(16) UNIQUE NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  password VARCHAR(255),
  access_count INTEGER DEFAULT 0
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_shares_share_code ON shares(share_code);
CREATE INDEX IF NOT EXISTS idx_shares_file_id ON shares(file_id);
CREATE INDEX IF NOT EXISTS idx_shares_created_by ON shares(created_by);

-- Create RPC function to increment access count
CREATE OR REPLACE FUNCTION increment_share_access(share_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE shares
  SET access_count = access_count + 1
  WHERE id = share_id;
END;
$$;

-- Enable RLS
ALTER TABLE shares ENABLE ROW LEVEL SECURITY;

-- Policy: Users can create shares for their own files
CREATE POLICY "Users can create shares for own files"
ON shares
FOR INSERT
TO authenticated
WITH CHECK (
  created_by = auth.uid() AND
  EXISTS (
    SELECT 1 FROM files
    WHERE files.id = shares.file_id
    AND files.owner_id = auth.uid()
  )
);

-- Policy: Users can view their own shares
CREATE POLICY "Users can view own shares"
ON shares
FOR SELECT
TO authenticated
USING (created_by = auth.uid());

-- Policy: Anyone can read shares by share_code (for public access)
CREATE POLICY "Public can read shares by code"
ON shares
FOR SELECT
TO anon, authenticated
USING (true);

-- Policy: Users can delete their own shares
CREATE POLICY "Users can delete own shares"
ON shares
FOR DELETE
TO authenticated
USING (created_by = auth.uid());

-- Grant execute permission on the RPC function
GRANT EXECUTE ON FUNCTION increment_share_access(UUID) TO anon, authenticated;
