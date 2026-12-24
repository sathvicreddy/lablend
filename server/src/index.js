import mongoose from 'mongoose';
import app from './app.js';

const { PORT = 4000, MONGODB_URI = 'mongodb://127.0.0.1:27017/lablend' } = process.env;

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
} catch (err) {
  console.error('Could not connect to MongoDB. Is it running?', err.message);
  process.exit(1);
}

// shortcut: only reachable from this machine because there is no login, open it up once auth exists.
app.listen(PORT, '127.0.0.1', (err) => {
  if (err) {
    console.error(`Could not start the API: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running on http://127.0.0.1:${PORT}`);
});
