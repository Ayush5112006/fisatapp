require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;
const galleryFile = path.join(__dirname, '..', 'gallery-data', 'gallery.json');

async function syncToMongoDB() {
  const client = new MongoClient(mongoUri, { family: 4 });
  
  try {
    console.log('🔄 Syncing photos to MongoDB...\n');
    
    await client.connect();
    console.log('✓ Connected to MongoDB');
    
    const db = client.db('hostel');
    
    // Read photos from JSON file
    if (!fs.existsSync(galleryFile)) {
      console.log('❌ No gallery.json file found');
      return;
    }
    
    const jsonData = JSON.parse(fs.readFileSync(galleryFile, 'utf-8'));
    console.log(`📁 Found ${jsonData.length} photo(s) in file`);
    
    // Insert each photo into MongoDB
    for (const photo of jsonData) {
      const existing = await db.collection('gallery').findOne({ _id: photo._id });
      
      if (existing) {
        console.log(`⏭️  Skipping (already exists): ${photo.originalFileName}`);
      } else {
        const result = await db.collection('gallery').insertOne(photo);
        console.log(`✅ Added: ${photo.originalFileName}`);
        console.log(`   ID: ${result.insertedId}`);
      }
    }
    
    console.log('\n✅ Sync completed successfully!');
    console.log('📊 Photos are now in MongoDB collection: gallery');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await client.close();
  }
}

syncToMongoDB();
