import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { MongoClient, ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
  }
});

app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/bidnow';
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret';

let db;
const client = new MongoClient(MONGO_URI);

async function start() {
  await client.connect();
  db = client.db();
  console.log('Connected to MongoDB (native driver).');

  // Indexes / unique constraints (optional but good practice to ensure uniqueness)
  await db.collection('users').createIndex({ email: 1 }, { unique: true });
  await db.collection('users').createIndex({ username: 1 }, { unique: true });

  // Verification loop every 5 seconds for ended auctions (no aggregate used)
  setInterval(async () => {
    try {
      const endedItems = await db.collection('items')
        .find({ status: 'active', endsAt: { $lte: new Date() } })
        .toArray();
      
      for (const item of endedItems) {
        await db.collection('items').updateOne(
          { _id: item._id },
          { $set: { status: 'ended' } }
        );
        const winner = item.currentBidder || null;
        
        io.to(`item:${item._id}`).emit('auction-ended', { 
          itemId: item._id, 
          winner, 
          finalPrice: item.currentPrice 
        });
        io.emit('item-updated', { 
          itemId: item._id, 
          currentPrice: item.currentPrice, 
          currentBidder: item.currentBidder, 
          status: 'ended' 
        });
      }
    } catch (e) {
      console.error(e);
    }
  }, 5000);

  server.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

// ---- Express Middleware ----
const requireAuth = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid token' });
  }
  const token = header.split(' ')[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload; // Contains id, username, email
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

// ---- Socket Middleware ----
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('unauthorized'));
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    socket.user = payload;
    next();
  } catch (err) {
    next(new Error('unauthorized'));
  }
});

// ---- Socket Events ----
io.on('connection', (socket) => {
  console.log('User connected via Socket.IO:', socket.user.username);

  socket.on('join-item', (itemId) => {
    socket.join(`item:${itemId}`);
  });

  socket.on('leave-item', (itemId) => {
    socket.leave(`item:${itemId}`);
  });

  socket.on('place-bid', async ({ itemId, amount }) => {
    try {
      if (!socket.user) {
        socket.emit('bid-rejected', { reason: 'not authenticated' });
        return;
      }

      if (!ObjectId.isValid(itemId)) {
        socket.emit('bid-rejected', { reason: 'invalid item id' });
        return;
      }

      const item = await db.collection('items').findOne({ _id: new ObjectId(itemId) });
      if (!item) {
        socket.emit('bid-rejected', { reason: 'item not found' });
        return;
      }

      // Rule 1: Cannot bid on own item
      if (item.ownerId.toString() === socket.user.id) {
        socket.emit('bid-rejected', { reason: 'cannot bid on your own item' });
        return;
      }

      // Rule 4 & Time Check
      if (item.status !== 'active' || new Date() > item.endsAt) {
        socket.emit('bid-rejected', { reason: 'auction is closed' });
        return;
      }

      // Rule 3: Amount strictly superior
      const numAmount = Number(amount);
      if (isNaN(numAmount) || numAmount <= item.currentPrice) {
        socket.emit('bid-rejected', { reason: 'amount too low' });
        return;
      }

      // Valid Bid -> Update DB
      await db.collection('items').updateOne(
        { _id: new ObjectId(itemId) },
        { $set: { currentPrice: numAmount, currentBidder: socket.user.username } }
      );

      const now = new Date();
      await db.collection('bids').insertOne({
        itemId: new ObjectId(itemId),
        bidder: socket.user.username,
        amount: numAmount,
        createdAt: now
      });

      // Broadcast new bid
      io.to(`item:${itemId}`).emit('new-bid', {
        itemId,
        amount: numAmount,
        bidder: socket.user.username,
        at: now
      });

      // Global update
      io.emit('item-updated', {
        itemId,
        currentPrice: numAmount,
        currentBidder: socket.user.username,
        status: 'active'
      });

    } catch (err) {
      console.error(err);
      socket.emit('bid-rejected', { reason: 'server error' });
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.user.username);
  });
});

// ---- REST API Routes ----

// Auth
app.post('/api/auth/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  if (!username || !email || !password) return res.status(400).json({ error: 'Missing fields' });

  const existingEmail = await db.collection('users').findOne({ email });
  const existingUsername = await db.collection('users').findOne({ username });
  
  if (existingEmail || existingUsername) {
    return res.status(400).json({ error: 'Username or Email already in use' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await db.collection('users').insertOne({
    username,
    email,
    password: hashedPassword
  });

  const payload = { id: result.insertedId.toString(), username, email };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '2h' });

  res.json({ token, user: payload });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await db.collection('users').findOne({ email });
  
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const payload = { id: user._id.toString(), username: user.username, email: user.email };
  const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '2h' });

  res.json({ token, user: payload });
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  const user = await db.collection('users').findOne({ _id: new ObjectId(req.user.id) });
  if (!user) return res.status(404).json({ error: 'User not found' });
  
  // Exclude password
  res.json({
    _id: user._id,
    username: user.username,
    email: user.email
  });
});

// Items
app.post('/api/items', requireAuth, async (req, res) => {
  const { title, description, startingPrice, durationMinutes } = req.body;
  if (!title || !description || startingPrice == null || !durationMinutes) {
    return res.status(400).json({ error: 'Missing fields' });
  }

  const price = Number(startingPrice);
  const duration = Number(durationMinutes);
  
  const endsAt = new Date(Date.now() + duration * 60000);

  const newItem = {
    title,
    description,
    startingPrice: price,
    currentPrice: price,
    currentBidder: null,
    endsAt,
    status: 'active',
    ownerId: new ObjectId(req.user.id),
    createdAt: new Date()
  };

  const result = await db.collection('items').insertOne(newItem);
  newItem._id = result.insertedId;

  // Optionnel : Notifier la création d'un item (piste d'extension)
  io.emit('item-listed', newItem);

  res.status(201).json(newItem);
});

app.get('/api/items', async (req, res) => {
  const { status } = req.query;
  const filter = {};
  if (status) { // $in requirement shown
    filter.status = { $in: status.split(',') };
  }
  
  const items = await db.collection('items')
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray();
    
  res.json(items);
});

app.get('/api/items/:id', async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const item = await db.collection('items').findOne({ _id: new ObjectId(req.params.id) });
  if (!item) return res.status(404).json({ error: 'not found' });
  res.json(item);
});

app.get('/api/items/:id/bids', requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  const bids = await db.collection('bids')
    .find({ itemId: new ObjectId(req.params.id) })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();
    
  res.json(bids);
});

app.delete('/api/items/:id', requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'invalid id' });
  
  // Filtre composé pour la sécurité
  const filter = {
    _id: new ObjectId(req.params.id),
    ownerId: new ObjectId(req.user.id),
    status: 'ended'
  };

  const result = await db.collection('items').deleteOne(filter);
  
  if (result.deletedCount === 0) {
    return res.status(403).json({ error: 'Not allowed to delete or item not found/not ended' });
  }

  res.json({ success: true });
});

start().catch(console.error);
