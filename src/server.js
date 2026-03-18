require('dotenv').config();

const cors = require('cors');
const { del, put } = require('@vercel/blob');
const express = require('express');
const fs = require('fs');
const multer = require('multer');
const path = require('path');
const { ObjectId } = require('mongodb');
const { connectDb, getDb } = require('./db');

const app = express();
const port = Number(process.env.PORT || 4000);
let dbConnectPromise;

function ensureDbConnected() {
  if (!dbConnectPromise) {
    dbConnectPromise = connectDb().catch((error) => {
      dbConnectPromise = undefined;
      throw error;
    });
  }
  return dbConnectPromise;
}

const hasBlobToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

// — File upload setup (photos & videos) —
const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const localDiskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^A-Za-z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  },
});

const blobMemoryStorage = multer.memoryStorage();

const allowedMimePrefixes = ['image/', 'video/'];
const multerFileFilter = (_req, file, cb) => {
  const mime = (file.mimetype || '').toLowerCase();
  const allowed = allowedMimePrefixes.some((prefix) => mime.startsWith(prefix));
  if (!allowed) {
    return cb(new Error('Only image and video files are allowed.'));
  }
  cb(null, true);
};

const upload = multer({
  storage: hasBlobToken ? blobMemoryStorage : localDiskStorage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
  fileFilter: multerFileFilter,
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));

app.use(async (_req, _res, next) => {
  try {
    await ensureDbConnected();
    next();
  } catch (error) {
    next(error);
  }
});

const toDateKey = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
};

const normalizeEmail = (value) => value?.toString().trim().toLowerCase() || '';

app.get('/', (_req, res) => {
  res.json({ ok: true, message: 'Backend API is live' });
});

app.get('/health', async (_req, res) => {
  try {
    const db = getDb();
    await db.command({ ping: 1 });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ ok: false, message: error.message });
  }
});

app.post('/auth/login', async (req, res) => {
  const db = getDb();
  const { email, password, role } = req.body || {};
  const normalized = normalizeEmail(email);

  if (!normalized || !role) {
    return res.status(400).json({ message: 'email and role are required' });
  }

  const user = await db.collection('users').findOne({ email: normalized });
  if (!user) return res.status(404).json({ message: 'User not found' });

  // Password check kept optional to match current app behavior.
  if (password && user.password && user.password !== password) {
    return res.status(401).json({ message: 'Invalid password' });
  }

  if (user.role !== role) {
    return res.status(400).json({ message: 'Role mismatch. Select correct role.' });
  }

  await db.collection('logins').insertOne({
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    time: new Date().toISOString(),
  });

  return res.json({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  });
});

app.post('/users', async (req, res) => {
  const db = getDb();
  const { name, email, password, role } = req.body || {};
  const normalized = normalizeEmail(email);

  if (!name || !normalized || !password || !role) {
    return res.status(400).json({ message: 'name, email, password, and role are required' });
  }

  const existing = await db.collection('users').findOne({ email: normalized });
  if (existing) return res.status(409).json({ message: 'User already exists' });

  const result = await db.collection('users').insertOne({
    name,
    email: normalized,
    password,
    role,
    createdAt: new Date().toISOString(),
  });

  return res.status(201).json({ id: result.insertedId.toString() });
});

app.get('/users', async (_req, res) => {
  const db = getDb();
  const users = await db
    .collection('users')
    .find({}, { projection: { password: 0 } })
    .sort({ name: 1 })
    .toArray();

  res.json(users.map((u) => ({ ...u, id: u._id.toString(), _id: undefined })));
});

app.put('/users/:id', async (req, res) => {
  const db = getDb();
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid user id' });

  const update = { updatedAt: new Date().toISOString() };
  if (req.body?.name) update.name = req.body.name;
  if (req.body?.email) update.email = normalizeEmail(req.body.email);
  if (req.body?.password) update.password = req.body.password;
  if (req.body?.role) update.role = req.body.role;

  await db.collection('users').updateOne({ _id: new ObjectId(id) }, { $set: update });
  res.json({ ok: true });
});

app.delete('/users/:id', async (req, res) => {
  const db = getDb();
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid user id' });

  await Promise.all([
    db.collection('users').deleteOne({ _id: new ObjectId(id) }),
    db.collection('attendance').deleteMany({ userId: id }),
    db.collection('logins').deleteMany({ userId: id }),
  ]);

  res.json({ ok: true });
});

app.post('/attendance/mark', async (req, res) => {
  const db = getDb();
  const { userId, meal, status } = req.body || {};
  const date = toDateKey(new Date());

  if (!userId || !meal || !status || !date) {
    return res.status(400).json({ message: 'userId, meal, status are required' });
  }

  await db.collection('attendance').updateOne(
    { userId, date, meal },
    {
      $set: {
        userId,
        date,
        meal,
        status,
        updatedAt: new Date().toISOString(),
      },
    },
    { upsert: true }
  );

  res.json({ ok: true });
});

app.get('/attendance/student/:userId/monthly', async (req, res) => {
  const db = getDb();
  const { userId } = req.params;
  const now = new Date();
  const prefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const rows = await db
    .collection('attendance')
    .find({ userId, date: { $regex: `^${prefix}` } })
    .sort({ date: -1 })
    .toArray();

  res.json(rows.map((r) => ({ ...r, id: r._id.toString(), _id: undefined })));
});

app.get('/attendance/by-date', async (req, res) => {
  const db = getDb();
  const date = toDateKey(req.query.date);
  if (!date) return res.status(400).json({ message: 'Valid date query is required' });

  const students = await db
    .collection('users')
    .find({ role: 'Student' }, { projection: { password: 0 } })
    .toArray();

  const attendanceRows = await db.collection('attendance').find({ date }).toArray();
  const attendanceMap = new Map(attendanceRows.map((a) => [`${a.userId}:${a.meal}`, a]));

  const out = [];
  for (const student of students) {
    const userId = student._id.toString();
    for (const meal of ['lunch', 'dinner']) {
      const row = attendanceMap.get(`${userId}:${meal}`);
      out.push({
        studentId: userId,
        name: student.name,
        email: student.email,
        date,
        meal,
        status: row?.status || 'Not Marked',
      });
    }
  }

  res.json(out);
});

app.post('/notifications', async (req, res) => {
  const db = getDb();
  const { type, details, createdBy } = req.body || {};
  if (!type || !details || !createdBy) {
    return res.status(400).json({ message: 'type, details, and createdBy are required' });
  }

  const result = await db.collection('notifications').insertOne({
    type,
    details,
    createdBy,
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: result.insertedId.toString() });
});

app.get('/notifications', async (_req, res) => {
  const db = getDb();
  const items = await db.collection('notifications').find().sort({ createdAt: -1 }).toArray();
  res.json(items.map((i) => ({ ...i, id: i._id.toString(), _id: undefined })));
});

// Upload a photo/video file; file binary stored on disk, metadata stored in MongoDB.
app.post('/gallery/upload', upload.single('file'), async (req, res) => {
  const db = getDb();
  if (!req.file) {
    return res.status(400).json({ message: 'file is required' });
  }

  const { mediaType, eventName, uploadedBy, originalFileName } = req.body || {};
  if (!mediaType || !uploadedBy) {
    if (req.file.path) fs.unlink(req.file.path, () => {});
    return res.status(400).json({ message: 'mediaType and uploadedBy are required' });
  }

  let url;
  let filename = req.file.filename || '';
  let blobPath = '';

  if (hasBlobToken) {
    if (!req.file.buffer) {
      return res.status(500).json({ message: 'Upload buffer missing.' });
    }

    const safeName = (originalFileName || req.file.originalname || 'upload')
      .replace(/[^A-Za-z0-9._-]/g, '_');
    const key = `gallery/${Date.now()}_${safeName}`;

    const blob = await put(key, req.file.buffer, {
      access: 'public',
      token: process.env.BLOB_READ_WRITE_TOKEN,
      contentType: req.file.mimetype || undefined,
      addRandomSuffix: false,
    });

    url = blob.url;
    blobPath = blob.pathname || '';
    filename = blob.pathname || safeName;
  } else {
    const host = process.env.BASE_URL || `http://localhost:${port}`;
    url = `${host}/uploads/${req.file.filename}`;
  }

  const result = await db.collection('gallery').insertOne({
    url,
    mediaType,
    eventName: eventName || '',
    uploadedBy,
    originalFileName: originalFileName || req.file.originalname || '',
    filename,
    blobPath,
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: result.insertedId.toString(), url });
});

app.post('/gallery', async (req, res) => {
  const db = getDb();
  const { url, mediaType, eventName, uploadedBy, originalFileName } = req.body || {};
  if (!url || !mediaType || !uploadedBy) {
    return res.status(400).json({ message: 'url, mediaType, and uploadedBy are required' });
  }

  const result = await db.collection('gallery').insertOne({
    url,
    mediaType,
    eventName: eventName || '',
    uploadedBy,
    originalFileName: originalFileName || '',
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({ id: result.insertedId.toString() });
});

app.get('/gallery', async (_req, res) => {
  const db = getDb();
  const items = await db.collection('gallery').find().sort({ createdAt: -1 }).toArray();
  res.json(items.map((i) => ({ ...i, id: i._id.toString(), _id: undefined })));
});

app.delete('/gallery/:id', async (req, res) => {
  const db = getDb();
  const { id } = req.params;
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid gallery id' });

  const item = await db.collection('gallery').findOne({ _id: new ObjectId(id) });
  await db.collection('gallery').deleteOne({ _id: new ObjectId(id) });

  // Remove media from blob storage or local disk.
  if (item?.blobPath && hasBlobToken) {
    try {
      await del(item.url, { token: process.env.BLOB_READ_WRITE_TOKEN });
    } catch (_error) {
      // Ignore cleanup failure to keep delete operation resilient.
    }
  } else if (item?.filename) {
    fs.unlink(path.join(uploadsDir, item.filename), () => {});
  }

  res.json({ ok: true });
});

app.put('/gallery/:id/event-name', async (req, res) => {
  const db = getDb();
  const { id } = req.params;
  const { eventName } = req.body || {};
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: 'Invalid gallery id' });

  await db.collection('gallery').updateOne(
    { _id: new ObjectId(id) },
    { $set: { eventName: eventName || '' } }
  );

  res.json({ ok: true });
});

app.get('/analytics/seven-day', async (_req, res) => {
  const db = getDb();
  const today = new Date();
  const labels = [];
  const loginCounts = [];
  const attendanceCounts = [];

  for (let i = 6; i >= 0; i -= 1) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const dateKey = toDateKey(day);
    labels.push(`${day.getDate()}/${day.getMonth() + 1}`);

    const loginCount = await db.collection('logins').countDocuments({ time: { $regex: `^${dateKey}` } });
    loginCounts.push(loginCount);

    const attendanceCount = await db.collection('attendance').countDocuments({ date: dateKey });
    attendanceCounts.push(attendanceCount);
  }

  res.json({ labels, loginCounts, attendanceCounts });
});

async function start() {
  try {
    await ensureDbConnected();
    app.listen(port, () => {
      console.log(`Backend API running at http://localhost:${port}`);
    });
  } catch (error) {
    console.error('Failed to start backend:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  start();
}

module.exports = app;
