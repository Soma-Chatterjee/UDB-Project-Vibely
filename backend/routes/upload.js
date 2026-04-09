const express = require('express');
const router = express.Router();
const multer = require('multer');
const { MongoClient, GridFSBucket } = require('mongodb');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const SECRET_KEY = process.env.JWT_SECRET || 'your-secret-key';

// Setup multer for in-memory file storage
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  }
});

// Middleware: Verify JWT
const authenticateToken = (req, res, next) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  try {
    const decoded = jwt.verify(token, SECRET_KEY);
    req.userId = decoded.userId;
    next();
  } catch (error) {
    res.status(403).json({ message: 'Invalid or expired token' });
  }
};

// Get MongoDB GridFSBucket
const getGridFSBucket = async () => {
  const connection = mongoose.connection;
  if (connection.readyState === 1) {
    return new GridFSBucket(connection.getClient().db());
  }
  throw new Error('Database not connected');
};

// UPLOAD single file to GridFS
router.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const bucket = await getGridFSBucket();
    const filename = `${req.userId}-${Date.now()}-${req.file.originalname}`;

    const uploadStream = bucket.openUploadStream(filename, {
      metadata: {
        userId: req.userId,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date()
      }
    });

    uploadStream.on('error', (error) => {
      res.status(500).json({ success: false, message: 'Upload failed', error: error.message });
    });

    uploadStream.on('finish', () => {
      res.json({
        success: true,
        fileId: uploadStream.id.toString(),
        filename,
        mimetype: req.file.mimetype,
        url: `/api/upload/file/${uploadStream.id.toString()}`
      });
    });

    uploadStream.end(req.file.buffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DOWNLOAD file from GridFS
router.get('/file/:fileId', async (req, res) => {
  try {
    const bucket = await getGridFSBucket();
    const { fileId } = req.params;

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID' });
    }

    const downloadStream = bucket.openDownloadStream(new mongoose.Types.ObjectId(fileId));

    downloadStream.on('error', (error) => {
      res.status(404).json({ success: false, message: 'File not found' });
    });

    downloadStream.on('file', (file) => {
      // Set proper MIME type from metadata
      const mimetype = file.metadata?.mimetype || 'application/octet-stream';
      res.set('Content-Type', mimetype);
      res.set('Content-Disposition', `inline; filename="${file.filename}"`);
    });

    downloadStream.pipe(res);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE file from GridFS
router.delete('/file/:fileId', authenticateToken, async (req, res) => {
  try {
    const { fileId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      return res.status(400).json({ success: false, message: 'Invalid file ID' });
    }

    const bucket = await getGridFSBucket();

    // First check if file exists and belongs to user
    const db = mongoose.connection.getClient().db();
    const filesCollection = db.collection('fs.files');
    const file = await filesCollection.findOne({ _id: new mongoose.Types.ObjectId(fileId) });

    if (!file) {
      return res.status(404).json({ success: false, message: 'File not found' });
    }

    if (file.metadata.userId !== req.userId) {
      return res.status(403).json({ success: false, message: 'Unauthorized' });
    }

    await bucket.delete(new mongoose.Types.ObjectId(fileId));
    res.json({ success: true, message: 'File deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
