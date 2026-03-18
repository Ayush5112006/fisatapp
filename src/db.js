const { MongoClient } = require('mongodb');

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  throw new Error('Missing MONGODB_URI in backend/.env');
}

const url = new URL(mongoUri);
url.searchParams.set('tlsAllowInvalidCertificates', 'true');

const client = new MongoClient(url.toString(), {
  family: 4,
  serverSelectionTimeoutMS: 15000,
  tls: true,
});

let database;

async function connectDb() {
  if (database) return database;
  await client.connect();
  database = client.db('hostel');

  // Basic indexes used by API queries.
  await Promise.all([
    database.collection('users').createIndex({ email: 1 }, { unique: true }),
    database.collection('attendance').createIndex({ userId: 1, date: 1, meal: 1 }, { unique: true }),
    database.collection('logins').createIndex({ time: -1 }),
    database.collection('notifications').createIndex({ createdAt: -1 }),
    database.collection('gallery').createIndex({ createdAt: -1 }),
  ]);

  return database;
}

function getDb() {
  if (!database) {
    throw new Error('Database is not connected yet.');
  }
  return database;
}

module.exports = {
  client,
  connectDb,
  getDb,
};
