const mongoose = require('mongoose');
const User = require('./models/User');
const Post = require('./models/Post');
const Conversation = require('./models/Conversation');
const Message = require('./models/Message');
require('dotenv').config();

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/social_media', {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

// Sample data
const firstNames = ['John', 'Sarah', 'Mike', 'Emily', 'Alex', 'Jessica', 'David', 'Amanda', 'Chris', 'Sophie', 'James', 'Emma', 'Robert', 'Olivia', 'William', 'Ava', 'Benjamin', 'Isabella', 'Lucas', 'Mia'];
const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin'];

const hobbies = ['Photography', 'Travel', 'Cooking', 'Gaming', 'Music', 'Fitness', 'Art', 'Reading', 'Hiking', 'Fashion', 'Coding', 'Design', 'Yoga', 'Sports', 'Coffee'];
const locations = ['New York, NY', 'Los Angeles, CA', 'Chicago, IL', 'Houston, TX', 'Phoenix, AZ', 'Philadelphia, PA', 'San Antonio, TX', 'San Diego, CA', 'Dallas, TX', 'San Jose, CA'];

const captions = [
  'Just another day in paradise! 🌴',
  'Living my best life ✨',
  'Can\'t believe it\'s already Friday! 🎉',
  'Coffee and creativity ☕',
  'Adventure awaits 🏔️',
  'Good vibes only 🌞',
  'Creating memories one moment at a time 📸',
  'Blessed and grateful 🙏',
  'Just being myself 💪',
  'Weekend plans? I\'m in! 🎊',
  'Finding beauty in the simple things 🌸',
  'Life is too short to not enjoy every moment 💖',
  'New project, new energy! 🚀',
  'Gratitude looks like this 😊',
  'Making it happen 💯',
];

const hashtags = [
  '#vibely', '#findyourcircle', '#shareyourvibe', '#dailypost', '#photooftheday',
  '#instagood', '#instadaily', '#instamoment', '#picoftheday', '#beautiful',
  '#lifestyle', '#happy', '#blessed', '#grateful', '#motivation',
  '#inspiration', '#creativity', '#growth', '#journey', '#positive'
];

// Random number generator
const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomItem = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomArray = (arr, min = 1, max = 3) => {
  const count = randomInt(min, max);
  const result = [];
  for (let i = 0; i < count; i++) {
    const item = randomItem(arr);
    if (!result.includes(item)) result.push(item);
  }
  return result;
};

// Generate random profile photo
const getRandomAvatar = (username) => {
  const colors = ['667eea', '764ba2', 'f093fb', '4facfe', '00f2fe', 'ff6b6b', 'ffd93d'];
  const color = randomItem(colors);
  return `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;
};

// Generate random cover photo
const getRandomCoverPhoto = () => {
  const ids = randomInt(1, 1000);
  return `https://picsum.photos/1200/400?random=${ids}`;
};

// Generate random image for posts
const getRandomPostImage = () => {
  const ids = randomInt(1, 1000);
  return `https://picsum.photos/500/500?random=${ids}`;
};

async function seedDatabase() {
  try {
    console.log('🗑️  Clearing existing data...');
    await User.deleteMany({});
    await Post.deleteMany({});
    await Conversation.deleteMany({});
    await Message.deleteMany({});

    console.log('👥 Creating 100 users...');
    const users = [];
    const userEmails = new Set();

    for (let i = 0; i < 100; i++) {
      const firstName = randomItem(firstNames);
      const lastName = randomItem(lastNames);
      const username = `${firstName.toLowerCase()}${lastName.toLowerCase()}${randomInt(100, 999)}`;
      
      // Generate unique email
      let email = `${username}@vibely.com`;
      let counter = 1;
      while (userEmails.has(email)) {
        email = `${username}${counter}@vibely.com`;
        counter++;
      }
      userEmails.add(email);

      const user = new User({
        username,
        email,
        password: 'Password123!', // Will be hashed by mongoose pre-save
        profilePhoto: getRandomAvatar(username),
        bio: `${randomArray(hobbies, 1, 2).join(', ')} | ${randomItem(locations)}`,
        website: Math.random() > 0.7 ? `https://${username}.com` : '',
        isVerified: Math.random() > 0.9 // 10% verified
      });

      await user.save();
      users.push(user);
    }

    console.log('✅ Users created');

    // Create follower relationships
    console.log('👫 Creating follower relationships...');
    for (const user of users) {
      const followCount = randomInt(5, 20);
      const potentialFollowers = users.filter(u => u._id.toString() !== user._id.toString());
      
      for (let i = 0; i < followCount; i++) {
        const potentialFollower = randomItem(potentialFollowers);
        if (!user.followers.includes(potentialFollower._id)) {
          user.followers.push(potentialFollower._id);
          if (!potentialFollower.following.includes(user._id)) {
            potentialFollower.following.push(user._id);
          }
        }
      }
      await user.save();
    }
    // Save the updated follower lists
    for (const user of users) {
      await user.save();
    }
    console.log('✅ Follower relationships created');

    // Create posts
    console.log('📸 Creating posts...');
    const posts = [];
    for (let i = 0; i < 150; i++) {
      const author = randomItem(users);
      const daysAgo = randomInt(0, 60);
      const post = new Post({
        author: author._id,
        caption: randomItem(captions),
        images: [
          {
            url: getRandomPostImage(),
            cloudinaryId: ''
          }
        ],
        location: randomItem(locations),
        hashtags: randomArray(hashtags, 2, 5),
        likes: randomArray(users, 0, 20).map(u => u._id),
        likeCount: 0,
        commentCount: 0,
        saveCount: 0,
        viewCount: randomInt(50, 500)
      });

      // Add likes count
      post.likeCount = post.likes.length;

      // Add random comments
      const commentCount = randomInt(0, 8);
      for (let j = 0; j < commentCount; j++) {
        const commenter = randomItem(users);
        post.comments.push({
          author: commenter._id,
          content: [
            'Love this! 🔥',
            'Amazing shot! 📸',
            'Absolutely beautiful! ✨',
            'Goals! 💭',
            'So inspiring! 💪',
            'Perfect! 😍',
            'This is fire 🔥',
            'Stunning 🌟',
            'Incredible work! 👏',
            'Keep it up! 🙌'
          ][randomInt(0, 9)],
          likes: randomArray(users, 0, 10).map(u => u._id),
          likeCount: 0
        });
      }
      post.commentCount = post.comments.length;

      // Update engagement score
      post.engagementScore = post.likeCount + (post.commentCount * 2) + (post.saveCount * 1.5);

      // Set creation date
      const createdDate = new Date();
      createdDate.setDate(createdDate.getDate() - daysAgo);
      post.createdAt = createdDate;

      await post.save();
      posts.push(post);
    }

    console.log('✅ Posts created');

    // Create conversations and messages
    console.log('💬 Creating conversations and messages...');
    const conversations = [];
    for (let i = 0; i < 50; i++) {
      const user1 = randomItem(users);
      let user2 = randomItem(users);
      
      // Ensure different users
      while (user2._id.toString() === user1._id.toString()) {
        user2 = randomItem(users);
      }

      const conversation = new Conversation({
        participants: [user1._id, user2._id]
      });

      await conversation.save();
      conversations.push(conversation);

      // Create messages
      const messageCount = randomInt(5, 20);
      for (let j = 0; j < messageCount; j++) {
        const sender = Math.random() > 0.5 ? user1 : user2;
        const recipient = sender._id.toString() === user1._id.toString() ? user2 : user1;

        const messages_list = [
          'Hey! How are you? 👋',
          'That sounds amazing! 🎉',
          'Let me know what you think 💭',
          'Would love to chat more about this',
          'Totally agree with you!',
          'Haha that\'s hilarious 😂',
          'Sounds like a plan! ✨',
          'Talk soon! 💬',
          'Can\'t wait to hear back from you',
          'That\'s so cool! 🔥',
          'What do you think about this?',
          'Let me know when you\'re free',
          'Absolutely! 👏',
          'I totally relate to that',
          'That made my day 😊'
        ];

        const message = new Message({
          conversationId: conversation._id,
          sender: sender._id,
          recipient: recipient._id,
          content: randomItem(messages_list),
          isRead: Math.random() > 0.3, // 70% are read
          readAt: Math.random() > 0.3 ? new Date() : null
        });

        await message.save();
      }

      // Set last message for conversation
      const lastMessage = await Message.findOne({ conversationId: conversation._id }).sort({ createdAt: -1 });
      conversation.lastMessage = lastMessage ? lastMessage._id : null;
      conversation.lastMessageAt = lastMessage ? lastMessage.createdAt : new Date();
      await conversation.save();
    }

    console.log('✅ Conversations and messages created');

    console.log('\n✨ Database seeding completed! ✨');
    console.log(`📊 Statistics:`);
    console.log(`   • Users: 100`);
    console.log(`   • Posts: 150`);
    console.log(`   • Conversations: 50`);
    console.log(`   • Messages: ${50 * randomInt(5, 20)} (approximately)`);
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding error:', error);
    process.exit(1);
  }
}

// Run seeding
seedDatabase();
