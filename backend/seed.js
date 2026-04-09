const mongoose = require('mongoose');
const User = require('./models/User');
const Post = require('./models/Post');
require('dotenv').config();

const seedDatabase = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/social_media');
    console.log('✅ Connected to MongoDB for seeding');

    // Clear existing data
    await User.deleteMany({});
    await Post.deleteMany({});
    console.log('🗑️ Cleared existing data');

    // Create test users
    const users = await User.create([
      {
        username: 'johndoe',
        email: 'john@example.com',
        password: 'Password123', // Will be hashed by pre-save hook
        profilePhoto: 'https://i.pravatar.cc/150?img=1',
        bio: 'Photography enthusiast and travel lover 📸',
        website: 'https://johndoe.com',
        followers: [],
        following: [],
        followerCount: 0,
        followingCount: 0,
        totalPosts: 0,
      },
      {
        username: 'sarasmith',
        email: 'sara@example.com',
        password: 'Password123',
        profilePhoto: 'https://i.pravatar.cc/150?img=2',
        bio: 'Fitness coach | Healthy lifestyle 💪',
        website: 'https://sarasmith.com',
        followers: [],
        following: [],
        followerCount: 0,
        followingCount: 0,
        totalPosts: 0,
      },
      {
        username: 'mikechen',
        email: 'mike@example.com',
        password: 'Password123',
        profilePhoto: 'https://i.pravatar.cc/150?img=3',
        bio: 'Tech writer | Coffee addict ☕',
        website: 'https://mikechen.com',
        followers: [],
        following: [],
        followerCount: 0,
        followingCount: 0,
        totalPosts: 0,
      },
      {
        username: 'emilyjones',
        email: 'emily@example.com',
        password: 'Password123',
        profilePhoto: 'https://i.pravatar.cc/150?img=4',
        bio: 'Designer | Art enthusiast 🎨',
        website: 'https://emilyjones.com',
        followers: [],
        following: [],
        followerCount: 0,
        followingCount: 0,
        totalPosts: 0,
      },
      {
        username: 'alexwilson',
        email: 'alex@example.com',
        password: 'Password123',
        profilePhoto: 'https://i.pravatar.cc/150?img=5',
        bio: 'Chef | Food blogger 🍜',
        website: 'https://alexwilson.com',
        followers: [],
        following: [],
        followerCount: 0,
        followingCount: 0,
        totalPosts: 0,
      },
    ]);

    console.log(`✅ Created ${users.length} test users`);

    // Set up follower relationships
    // John follows Sara, Mike, and Emily
    users[0].following = [users[1]._id, users[2]._id, users[3]._id];
    users[0].followingCount = 3;
    
    // Sara follows John and Emily
    users[1].following = [users[0]._id, users[3]._id];
    users[1].followingCount = 2;
    users[1].followers = [users[0]._id];
    users[1].followerCount = 1;

    // Mike follows John
    users[2].following = [users[0]._id];
    users[2].followingCount = 1;
    users[2].followers = [users[0]._id];
    users[2].followerCount = 1;

    // Emily follows everyone
    users[3].following = [users[0]._id, users[1]._id, users[2]._id, users[4]._id];
    users[3].followingCount = 4;
    users[3].followers = [users[0]._id, users[1]._id];
    users[3].followerCount = 2;

    // Alex follows John and Sara
    users[4].following = [users[0]._id, users[1]._id];
    users[4].followingCount = 2;
    users[4].followers = [users[3]._id];
    users[4].followerCount = 1;

    await Promise.all(users.map(user => user.save()));
    console.log('✅ Set up follower relationships');

    // Create test posts
    const posts = await Post.create([
      {
        author: users[0]._id,
        caption: 'Beautiful sunset at the beach! 🌅 Nothing beats nature\'s golden hour.',
        location: 'Santa Monica Beach',
        images: [
          { url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=500', cloudinaryId: '' }
        ],
        hashtags: ['sunset', 'beach', 'nature', 'travel', 'photography'],
        likes: [users[1]._id, users[2]._id, users[3]._id],
        likeCount: 3,
        saves: [users[1]._id],
        saveCount: 1,
        comments: [
          { author: users[1]._id, content: 'Absolutely stunning! 😍', likes: [users[0]._id] },
          { author: users[3]._id, content: 'I need a vacation there ASAP!', likes: [] },
        ],
        commentCount: 2,
        isVisible: true,
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      },
      {
        author: users[1]._id,
        caption: 'Morning workout complete! Starting the day with a 5k run. #FitLife #NoExcuses 💪',
        location: 'Central Park',
        images: [
          { url: 'https://images.unsplash.com/photo-1552196881-721bb62b942f?w=500', cloudinaryId: '' }
        ],
        hashtags: ['fitness', 'workout', 'health', 'motivation', 'running'],
        likes: [users[0]._id, users[2]._id],
        likeCount: 2,
        saves: [],
        saveCount: 0,
        comments: [
          { author: users[0]._id, content: 'Impressive! Keep it up! 🔥', likes: [users[1]._id] },
        ],
        commentCount: 1,
        isVisible: true,
        createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
      },
      {
        author: users[2]._id,
        caption: 'Just launched my new tech blog! Articles on web development, cybersecurity, and AI. Check it out!',
        location: 'San Francisco',
        images: [
          { url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=500', cloudinaryId: '' }
        ],
        hashtags: ['tech', 'programming', 'webdev', 'coding', 'blog'],
        likes: [users[0]._id, users[1]._id, users[3]._id, users[4]._id],
        likeCount: 4,
        saves: [users[0]._id, users[4]._id],
        saveCount: 2,
        comments: [
          { author: users[0]._id, content: 'Congrats on the launch! 🎉', likes: [users[2]._id] },
          { author: users[4]._id, content: 'Excited to read your posts!', likes: [] },
        ],
        commentCount: 2,
        isVisible: true,
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000), // 3 hours ago
      },
      {
        author: users[3]._id,
        caption: 'New art collection released! Each piece tells a story. Available for pre-order. 🎨',
        location: 'NYC Art Gallery',
        images: [
          { url: 'https://images.unsplash.com/photo-1561214115-6d2f1b0609fa?w=500', cloudinaryId: '' }
        ],
        hashtags: ['art', 'design', 'artist', 'creative', 'painting'],
        likes: [users[0]._id, users[1]._id, users[2]._id],
        likeCount: 3,
        saves: [users[0]._id],
        saveCount: 1,
        comments: [
          { author: users[1]._id, content: 'This is absolutely beautiful! 😍', likes: [users[3]._id, users[2]._id] },
        ],
        commentCount: 1,
        isVisible: true,
        createdAt: new Date(),
      },
      {
        author: users[4]._id,
        caption: 'Homemade pasta night! Fresh ingredients, homemade sauce, pure happiness 🍝',
        location: 'My Kitchen',
        images: [
          { url: 'https://images.unsplash.com/photo-1612874742237-415221591c3f?w=500', cloudinaryId: '' }
        ],
        hashtags: ['food', 'cooking', 'pasta', 'homemade', 'foodie'],
        likes: [users[0]._id, users[1]._id],
        likeCount: 2,
        saves: [users[1]._id, users[3]._id],
        saveCount: 2,
        comments: [
          { author: users[1]._id, content: 'Looks delicious! Recipe please? 🤤', likes: [users[4]._id] },
        ],
        commentCount: 1,
        isVisible: true,
        createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
      },
    ]);

    console.log(`✅ Created ${posts.length} test posts`);

    // Update user post counts
    users[0].totalPosts = 1;
    users[1].totalPosts = 1;
    users[2].totalPosts = 1;
    users[3].totalPosts = 1;
    users[4].totalPosts = 1;

    await Promise.all(users.map(user => user.save()));

    console.log('✅ Database seeded successfully!');
    console.log('\n📝 Test Accounts:');
    console.log('------------------------------');
    users.forEach(user => {
      console.log(`Username: ${user.username} | Email: ${user.email} | Password: Password123`);
    });
    console.log('------------------------------\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    process.exit(1);
  }
};

// Run seeding
seedDatabase();
