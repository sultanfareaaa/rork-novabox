-- Partner Program / Earnings System Migration
-- This migration creates the necessary tables for tracking file views and user earnings

-- Create view_logs table to track each file view
CREATE TABLE IF NOT EXISTS view_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  file_id UUID NOT NULL REFERENCES files(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  viewer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  viewed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  earnings DECIMAL(10, 6) NOT NULL DEFAULT 0.0015,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create user_wallets table to track user earnings and balance
CREATE TABLE IF NOT EXISTS user_wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  total_views INTEGER NOT NULL DEFAULT 0,
  total_earnings DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_view_logs_owner_id ON view_logs(owner_id);
CREATE INDEX IF NOT EXISTS idx_view_logs_file_id ON view_logs(file_id);
CREATE INDEX IF NOT EXISTS idx_view_logs_viewed_at ON view_logs(viewed_at);

-- Create RLS (Row Level Security) policies for view_logs
ALTER TABLE view_logs ENABLE ROW LEVEL SECURITY;

-- Users can view their own view logs
CREATE POLICY "Users can view their own view logs" ON view_logs
  FOR SELECT
  USING (owner_id = auth.uid());

-- Anyone can insert view logs (for tracking views from anonymous users)
CREATE POLICY "Anyone can insert view logs" ON view_logs
  FOR INSERT
  WITH CHECK (true);

-- Create RLS policies for user_wallets
ALTER TABLE user_wallets ENABLE ROW LEVEL SECURITY;

-- Users can view their own wallet
CREATE POLICY "Users can view their own wallet" ON user_wallets
  FOR SELECT
  USING (user_id = auth.uid());

-- Service role can create/update wallets
CREATE POLICY "Service role can manage wallets" ON user_wallets
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Create a function to automatically update wallet when a view is recorded
CREATE OR REPLACE FUNCTION update_wallet_on_view()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert or update the wallet for the file owner
  INSERT INTO user_wallets (user_id, balance, total_views, total_earnings, last_updated)
  VALUES (NEW.owner_id, NEW.earnings, 1, NEW.earnings, NOW())
  ON CONFLICT (user_id)
  DO UPDATE SET
    balance = user_wallets.balance + NEW.earnings,
    total_views = user_wallets.total_views + 1,
    total_earnings = user_wallets.total_earnings + NEW.earnings,
    last_updated = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update wallet on view
DROP TRIGGER IF EXISTS trigger_update_wallet_on_view ON view_logs;
CREATE TRIGGER trigger_update_wallet_on_view
  AFTER INSERT ON view_logs
  FOR EACH ROW
  EXECUTE FUNCTION update_wallet_on_view();

-- Grant necessary permissions
GRANT SELECT, INSERT ON view_logs TO anon, authenticated;
GRANT SELECT ON user_wallets TO authenticated;
GRANT ALL ON user_wallets TO service_role;
