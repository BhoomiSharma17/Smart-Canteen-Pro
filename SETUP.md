# Smart Canteen Pro - Setup Guide

## MongoDB Setup (Recommended)

### Option 1: Install MongoDB locally
1. **Download MongoDB Community Server**: https://www.mongodb.com/try/download/community
2. **Install MongoDB** - Run the installer with default settings
3. **Start MongoDB Service**:
   ```bash
   # Windows
   net start MongoDB
   
   # Or start manually
   "C:\Program Files\MongoDB\Server\7.0\bin\mongod.exe" --dbpath="C:\data\db"
   ```
4. **Create data directory** if it doesn't exist:
   ```bash
   mkdir C:\data\db
   ```

### Option 2: Use MongoDB Atlas (Cloud)
1. **Sign up**: https://www.mongodb.com/cloud/atlas/register
2. **Create free cluster**
3. **Get connection string** from your cluster
4. **Update .env file**:
   ```
   MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/smart-canteen-pro
   ```

### Option 3: Use without MongoDB (Current Setup)
The app currently works with file-based storage as fallback:
- Users stored in `server/src/data/users.json`
- Orders stored in `server/src/data/orders.json`
- No database required for basic functionality

## Razorpay Setup (For Production Payments)

### Test Mode (Current)
The app uses test credentials that won't process real payments:
- Test Key: `rzp_test_00000000000000000`
- Test Secret: `test_secret_00000000000000000`

### Production Setup
1. **Create Razorpay Account**: https://razorpay.com/signup
2. **Get API Keys** from Dashboard → Settings → API Keys
3. **Update .env file**:
   ```
   RAZORPAY_KEY_ID=your_live_key_id
   RAZORPAY_KEY_SECRET=your_live_key_secret
   ```

## Quick Start

### Without MongoDB (File Storage)
```bash
# Server is already running with fallback storage
# Just start the client if needed
cd client
npm run dev
```

### With MongoDB (Recommended)
```bash
# 1. Install and start MongoDB (see above)
# 2. Update .env with your MongoDB URI
# 3. Restart server
cd server
npm run dev
```

## Environment Variables

Copy `.env.example` to `.env` and update:
```bash
# Server
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/smart-canteen-pro
CLIENT_URL=http://localhost:3001
JWT_SECRET=your_strong_jwt_secret

# Razorpay
RAZORPAY_KEY_ID=your_razorpay_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret

# Client
VITE_API_URL=http://localhost:5000
```

## Troubleshooting

### Login Issues
- **Without MongoDB**: App uses file storage, should work immediately
- **With MongoDB**: Ensure MongoDB is running and connection string is correct

### Payment Issues
- **Test Mode**: Payments won't actually process (test credentials)
- **Production Mode**: Use real Razorpay keys for live payments

### Port Conflicts
- **Server**: Default port 5000
- **Client**: Default port 3001 (changed from 3000)
- Check if ports are in use and change if needed

## Features Status

✅ **Working without MongoDB**:
- User authentication (file-based)
- Restaurant and menu data
- Cart functionality
- Coupon system
- Order management (file-based)

🚧 **Requires MongoDB for full functionality**:
- Persistent user data
- Advanced order tracking
- Analytics and reporting
- Scalability

## Development

The app is designed to work seamlessly with or without MongoDB:
- **Database Available**: Uses MongoDB for all operations
- **Database Unavailable**: Falls back to file storage automatically
- **Production**: Always use MongoDB for reliability
