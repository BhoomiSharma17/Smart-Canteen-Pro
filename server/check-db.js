const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from server/.env
dotenv.config({ path: path.join(__dirname, '.env') });

const checkDatabase = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌ Error: MONGODB_URI is not defined in server/.env file.');
    process.exit(1);
  }

  console.log('⏳ Connecting to MongoDB Atlas...');
  try {
    await mongoose.connect(uri);
    console.log(`✅ Connected successfully to: ${mongoose.connection.host}\n`);
    
    // Define schema-less models locally for quick count query checks
    const Restaurant = mongoose.models.Restaurant || mongoose.model('Restaurant', new mongoose.Schema({}, { strict: false }));
    const MenuItem = mongoose.models.MenuItem || mongoose.model('MenuItem', new mongoose.Schema({}, { strict: false }));
    const User = mongoose.models.User || mongoose.model('User', new mongoose.Schema({}, { strict: false }));
    const Order = mongoose.models.Order || mongoose.model('Order', new mongoose.Schema({}, { strict: false }));
    const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', new mongoose.Schema({}, { strict: false }));

    const userCount = await User.countDocuments();
    const restaurantCount = await Restaurant.countDocuments();
    const menuItemCount = await MenuItem.countDocuments();
    const orderCount = await Order.countDocuments();
    const couponCount = await Coupon.countDocuments();

    console.log('📊 ====== DATABASE STATUS REPORT ======');
    console.log(`👥 Registered Users : ${userCount}`);
    console.log(`🏪 Active Restaurants: ${restaurantCount}`);
    console.log(`🍲 Menu Items (Dishes): ${menuItemCount}`);
    console.log(`💳 Total Orders      : ${orderCount}`);
    console.log(`🏷️  Active Coupons    : ${couponCount}`);
    console.log('=======================================\n');

    if (restaurantCount > 0) {
      console.log('🏪 Seeded Canteens and Dish Counts:');
      const restaurants = await Restaurant.find().sort({ name: 1 });
      for (const r of restaurants) {
        // Handle both DB ref styles
        const dishCount = await MenuItem.countDocuments({ restaurant: r._id });
        console.log(`   📍 ${r.name.padEnd(25)} | Cuisine: ${r.cuisine.padEnd(30)} | Dishes: ${dishCount} items (Category: ${r.category || 'meals'})`);
      }
    }
  } catch (err) {
    console.error('❌ Database query connection failed:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from database.');
    process.exit(0);
  }
};

checkDatabase();
