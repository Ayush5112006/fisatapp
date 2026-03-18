require('dotenv').config();
const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  console.error('Missing MONGODB_URI in backend/.env');
  process.exit(1);
}

const client = new MongoClient(mongoUri, {
  family: 4,
  serverSelectionTimeoutMS: 15000,
});

async function connectDB() {
  try {
    await client.connect();

    console.log('MongoDB Connected');

    const db = client.db('hostel');
    const collection = db.collection('students');

    await collection.insertOne({
      name: 'Rahul',
      room: 101,
      feesPaid: true,
    });

    console.log('Student inserted');
  } catch (error) {
    if (error?.name === 'MongoServerSelectionError' || error?.name === 'MongoNetworkError') {
      console.error('MongoDB connection failed. Check Atlas Network Access (IP whitelist) and local firewall/proxy settings.');
    }
    console.error(error);
  } finally {
    await client.close();
  }
}

connectDB();
