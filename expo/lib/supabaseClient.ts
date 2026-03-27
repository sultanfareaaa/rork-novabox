import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-url-polyfill/auto';

// حط رابط مشروعك في Supabase
const SUPABASE_URL = 'https://zrqeqghpjlycgdcofine.supabase.co';

// حط الـ anon key حق مشروعك بين علامتي تنصيص ""
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpycWVxZ2hwamx5Y2dkY29maW5lIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM4OTg3MzIsImV4cCI6MjA3OTQ3NDczMn0.wWUp3WB9AqhcB6G2h2946p4Zc_U583CYJeDEIp4PJts';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage as any,
    storageKey: 'novabox-auth',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export default supabase;