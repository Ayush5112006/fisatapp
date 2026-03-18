require('dotenv').config();
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;
console.log('MONGODB_URI:', mongoUri ? 'Set' : 'Not set');

if (!mongoUri) {
  console.error('❌ Missing MONGODB_URI in backend/.env');
  process.exit(1);
}

const client = new MongoClient(mongoUri, {
  family: 4,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 5000,
  connectTimeoutMS: 5000,
});

async function addTestPhoto() {
  
  try {
    console.log('Connecting to MongoDB...');
    await client.connect();
    console.log('✓ Connected to MongoDB');
    
    const db = client.db('hostel');
    console.log('✓ Connected to database: hostel');
    
    // Insert a test gallery photo
    console.log('Inserting test photo...');
    const result = await db.collection('gallery').insertOne({
      url: 'http://localhost:4000/uploads/test-photo.jpg',
      mediaType: 'photo',
      eventName: 'Test Event',
      uploadedBy: 'admin',
      originalFileName: 'test-photo.jpg',
      filename: 'test-photo.jpg',
      createdAt: new Date().toISOString(),
    });
    
    console.log('✓ Test photo added to MongoDB');
    console.log('  ID:', result.insertedId.toString());
    console.log('  URL:', 'http://localhost:4000/uploads/test-photo.jpg');
    console.log('  Event:', 'Test Event');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    console.log('Closing connection...');
    await client.close();
    console.log('✓ Done');
  }
}

addTestPhoto();
