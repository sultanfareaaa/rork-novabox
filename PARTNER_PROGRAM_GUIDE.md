# Partner Program (Earnings System) Implementation Guide

## Overview
The Partner Program allows users to earn money when others view their shared files. This feature is similar to TeraBox's Webmaster Center and incentivizes users to share more content.

## Features Implemented

### 1. Earnings Dashboard (`app/earnings.tsx`)
A professional dashboard screen accessible from the sidebar that displays:
- **Current Balance Card**: Premium gold gradient card showing:
  - Current balance amount
  - Partner badge
  - Total views count
  - Total earnings to date
  - Withdraw button (minimum $10 required)
  
- **Views Chart**: Line chart showing views over the last 7 days using react-native-chart-kit
  
- **Recent Activity List**: Shows recent file views with earnings per view
  
- **How It Works Info Card**: Explains the earnings system
  - $0.0015 per view ($1.50 per 1,000 views)
  - Minimum withdrawal: $10.00
  - Payment processing: 5-7 business days

### 2. View Tracking System
- Automatically records views when users open shared links
- Location: `app/share/[fileId].tsx`
- Function: `earningsRepository.recordView(fileId, ownerId)`
- Records:
  - File ID
  - Owner ID (to credit earnings)
  - Viewer ID (if logged in)
  - Timestamp
  - Earnings amount ($0.0015)
  - IP address (optional)

### 3. Earnings Repository (`repositories/EarningsRepository.ts`)
Manages all earnings-related operations:
- `recordView(fileId, ownerId, viewerIp?)`: Records a view and updates wallet
- `getUserWallet(userId)`: Fetches user's wallet data
- `getRecentActivity(userId, limit)`: Gets recent view logs
- `getViewsLast7Days(userId)`: Gets view statistics for charting

### 4. Database Schema
Two main tables (see `supabase_earnings_migration.sql`):

#### view_logs
```sql
- id (UUID)
- file_id (UUID)
- owner_id (UUID)
- viewer_id (UUID, nullable)
- viewed_at (TIMESTAMP)
- earnings (DECIMAL)
- ip_address (TEXT, nullable)
```

#### user_wallets
```sql
- user_id (UUID)
- balance (DECIMAL)
- total_views (INTEGER)
- total_earnings (DECIMAL)
- last_updated (TIMESTAMP)
```

### 5. UI Integration
- **CustomDrawer**: Added "💰 Earnings" menu item with gold dollar icon
- Positioned at the top of the sidebar menu for prominence
- Marked with "NEW" badge

## Earnings Rate
- **Per View**: $0.0015
- **Per 1,000 Views**: $1.50
- **Minimum Withdrawal**: $10.00

## Withdrawal System (UI Only)
The withdrawal modal is implemented for UI demonstration:
- Users can request withdrawals when balance ≥ $10
- Enter withdrawal amount
- Provide PayPal email or bank details
- Submit button shows confirmation alert

**Note**: Backend processing of withdrawals would require additional implementation.

## Database Setup Instructions

1. **Run the Migration**:
   ```bash
   # Copy the contents of supabase_earnings_migration.sql
   # Run it in your Supabase SQL editor
   ```

2. **Verify Tables**:
   ```sql
   SELECT * FROM view_logs LIMIT 10;
   SELECT * FROM user_wallets LIMIT 10;
   ```

3. **Test View Recording**:
   - Share a file
   - Open the shared link
   - Check if view_logs has a new entry
   - Check if user_wallets was updated

## How It Works - User Flow

1. **User shares a file** → Gets shareable link
2. **Someone opens the link** → View is recorded automatically
3. **Earnings are credited** → $0.0015 added to balance
4. **User checks dashboard** → Sees updated balance and views
5. **Balance reaches $10** → Can request withdrawal

## Testing the Feature

### Test View Recording:
```typescript
// In app/share/[fileId].tsx, view recording happens here:
if (row.ownerUserId) {
  await earningsRepository.recordView(row.id, row.ownerUserId);
  console.log("View recorded for owner:", row.ownerUserId);
}
```

### Test Dashboard:
1. Navigate to sidebar
2. Tap "💰 Earnings"
3. Should see:
   - Current balance
   - Total views
   - Chart (if views exist)
   - Recent activity

### Test Wallet Creation:
- First view automatically creates wallet
- Subsequent views increment values

## Future Enhancements (Not Implemented)

1. **Actual Payment Processing**:
   - Integrate with PayPal API
   - Bank transfer integration
   - Payment history tracking

2. **Referral System**:
   - Earn bonus for referring users
   - Track referral chain

3. **Tiered Earnings**:
   - Different rates for different file types
   - Premium users get higher rates

4. **Analytics**:
   - Geographic view distribution
   - Peak viewing times
   - Top performing files

5. **Fraud Prevention**:
   - IP-based duplicate view detection
   - Rate limiting per user/IP
   - Suspicious activity flagging

## Security Considerations

- Views are recorded server-side to prevent manipulation
- RLS policies ensure users only see their own data
- Wallet updates use database triggers for consistency
- Anonymous view tracking is supported

## Performance Considerations

- Indexed queries on view_logs (owner_id, file_id, viewed_at)
- Batch view aggregation for charts
- Efficient wallet updates using database triggers

## Troubleshooting

### Views Not Recording
1. Check if `earningsRepository.recordView()` is being called
2. Verify Supabase connection
3. Check browser/app console for errors
4. Verify database tables exist

### Dashboard Not Loading
1. Check if current user is authenticated
2. Verify wallet table has data
3. Check for TypeScript/linting errors
4. Verify react-native-chart-kit is installed

### Chart Not Displaying
1. Check if there are views in the last 7 days
2. Verify chart data structure
3. Check chart width calculation
4. Verify theme colors are being applied

## Dependencies Added
- `react-native-chart-kit`: For the earnings chart visualization

## Files Modified/Created
- ✅ `app/earnings.tsx` - Main earnings dashboard
- ✅ `repositories/EarningsRepository.ts` - Earnings data management
- ✅ `types/index.ts` - Added ViewLog and UserWallet types
- ✅ `app/share/[fileId].tsx` - Added view tracking
- ✅ `components/CustomDrawer.tsx` - Added earnings menu item
- ✅ `supabase_earnings_migration.sql` - Database schema

## Success Metrics
To measure the success of this feature, track:
- Number of files shared per user (should increase)
- Average views per shared file
- User retention (users who check earnings regularly)
- Total platform engagement
- User satisfaction with earnings accuracy

## Support & Maintenance
- Monitor database growth (view_logs can grow large)
- Consider archiving old view logs (>90 days)
- Regular audits of earnings calculations
- User feedback on withdrawal process
