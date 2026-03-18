const fs = require('fs');
const path = require('path');

const galleryDir = path.join(__dirname, '..', 'gallery-data');
const galleryFile = path.join(galleryDir, 'gallery.json');

// Ensure directory exists
if (!fs.existsSync(galleryDir)) {
  fs.mkdirSync(galleryDir, { recursive: true });
}

function loadGallery() {
  if (fs.existsSync(galleryFile)) {
    const data = fs.readFileSync(galleryFile, 'utf-8');
    return JSON.parse(data);
  }
  return [];
}

function saveGallery(items) {
  fs.writeFileSync(galleryFile, JSON.stringify(items, null, 2), 'utf-8');
}

async function addPhotoToFile() {
  const items = loadGallery();
  
  const newPhoto = {
    _id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    url: 'http://localhost:4000/uploads/sql-joins-meme.jpg',
    mediaType: 'photo',
    eventName: 'SQL Tutorial - Join Types Explained',
    uploadedBy: 'admin',
    originalFileName: 'sql-joins-meme.jpg',
    filename: 'sql-joins-meme.jpg',
    createdAt: new Date().toISOString(),
  };
  
  items.push(newPhoto);
  saveGallery(items);
  
  console.log('\n✅ SUCCESS! Photo added to file storage');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  📷 Document ID:', newPhoto._id);
  console.log('  🎬 Media Type:', newPhoto.mediaType);
  console.log('  🏷️  Event:', newPhoto.eventName);
  console.log('  👤 Uploaded By:', newPhoto.uploadedBy);
  console.log('  📁 Filename:', newPhoto.filename);
  console.log('  🔗 URL:', newPhoto.url);
  console.log('  💾 Storage:', `${galleryFile}`);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\n📌 Note: Data stored in JSON file (fallback storage)');
  console.log('   MongoDB will be synced when connection is restored.');
}

addPhotoToFile().catch(e => {
  console.error('Error:', e.message);
  process.exit(1);
});
