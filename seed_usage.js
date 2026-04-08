const mongoose = require('mongoose');
const UsageLog = require('./models/UsageLog');
const User = require('./models/User');
require('dotenv').config();

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/zenscreen_db', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

async function seedData() {
  try {
    const defaultUserId = "60c72b2f9b1d8b001c8e4b5a"; // A random valid ObjectId
    
    // Create a dummy user just for testing
    let user = await User.findById(defaultUserId);
    if (!user) {
        user = new User({ _id: defaultUserId, name: 'Test User', email: 'test@test.com', password: 'password' });
        await user.save();
    }

    console.log("Clearing old usage logs...");
    await UsageLog.deleteMany({ user_id: defaultUserId });

    const logs = [];
    const now = new Date();
    
    for (let i = 0; i < 7; i++) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        
        // Add Social Media
        logs.push(new UsageLog({
            user_id: defaultUserId,
            app_name: 'Instagram',
            category: 'social_media',
            usage_time: Math.floor(Math.random() * 120) + 30, // 30-150 mins
            unlock_count: Math.floor(Math.random() * 20) + 5,
            is_night_usage: Math.random() > 0.5,
            timestamp: date
        }));

        // Add Productivity
        logs.push(new UsageLog({
            user_id: defaultUserId,
            app_name: 'VS Code',
            category: 'productivity',
            usage_time: Math.floor(Math.random() * 200) + 60, // 60-260 mins
            unlock_count: Math.floor(Math.random() * 10) + 2,
            is_night_usage: false,
            timestamp: date
        }));
    }

    await UsageLog.insertMany(logs);
    console.log("Seed complete. Added 14 logs.");
    process.exit(0);

  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seedData();
