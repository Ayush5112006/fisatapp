require('dotenv').config();
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;

async function addSQLJoinsMeme() {
  const client = new MongoClient(mongoUri, { family: 4 });
  
  try {
    console.log('📸 Adding SQL Joins Meme to MongoDB...\n');
    
    await client.connect();
    console.log('✓ Connected to MongoDB');
    
    const db = client.db('hostel');
    
    // Photo metadata
    const photoData = {
      url: 'http://localhost:4000/uploads/sql-joins-meme.jpg',
      mediaType: 'photo',
      eventName: 'SQL Tutorial: The Table Matchmakers - A SQL JOIN Drama Skit',
      uploadedBy: 'admin',
      originalFileName: 'sql-joins-meme.jpg',
      filename: 'sql-joins-meme.jpg',
      description: 'Educational meme explaining INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL OUTER JOIN with visual scene representations',
      createdAt: new Date().toISOString(),
    };
    
    // Insert into MongoDB
    const result = await db.collection('gallery').insertOne(photoData);
    
    console.log('\n✅ SUCCESS! Photo added to MongoDB');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('  📷 Document ID:', result.insertedId.toString());
    console.log('  🎬 Media Type:', photoData.mediaType);
    console.log('  🏷️  Event:', photoData.eventName);
    console.log('  👤 Uploaded By:', photoData.uploadedBy);
    console.log('  📁 Filename:', photoData.filename);
    console.log('  📝 Description:', photoData.description);
    console.log('  🔗 URL:', photoData.url);
    console.log('  📅 Created:', photoData.createdAt);
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('✅ Photo is now in MongoDB gallery collection!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

addSQLJoinsMeme();
