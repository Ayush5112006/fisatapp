// Disable TLS verification at process level
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

require('dotenv').config();
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;
console.log('📸 Adding test photo to MongoDB...');
console.log('MONGODB_URI:', mongoUri ? '✓ Set' : '✗ Not set');

if (!mongoUri) {
  console.error('❌ Missing MONGODB_URI in backend/.env');
  process.exit(1);
}

const client = new MongoClient(mongoUri, {
  family: 4,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 10000,
  connectTimeoutMS: 10000,
  retryWrites: true,
});

async function addTestPhoto() {
  try {
    console.log('🔌 Connecting to MongoDB...');
    await client.connect();
    console.log('✓ Connected successfully');
    
    const db = client.db('hostel');
    
    // Insert a test gallery photo
    console.log('📤 Inserting photo...');
    const photoData = {
      url: 'http://localhost:4000/uploads/sql-joins-meme.jpg',
      mediaType: 'photo',
      eventName: 'SQL Tutorial - Join Types Explained',
      uploadedBy: 'admin',
      originalFileName: 'sql-joins-meme.jpg',
      filename: 'sql-joins-meme.jpg',
      createdAt: new Date().toISOString(),
    };
    
    const result = await db.collection('gallery').insertOne(photoData);
    
    console.log('\n✅ SUCCESS! Photo added to MongoDB');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('  📷 Document ID:', result.insertedId.toString());
    console.log('  🎬 Media Type:', photoData.mediaType);
    console.log('  🏷️  Event:', photoData.eventName);
    console.log('  👤 Uploaded By:', photoData.uploadedBy);
    console.log('  📁 Filename:', photoData.filename);
    console.log('  🔗 URL:', photoData.url);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.code === 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR') {
      console.error('\n⚠️  SSL/TLS Error - This is typically a network/firewall issue.');
      console.error('   Try: https://cloud.mongodb.com → Network Access → Add 0.0.0.0/0');
    }
    process.exit(1);
  } finally {
    console.log('🔌 Closing connection...');
    await client.close();
  }
}

addTestPhoto();
