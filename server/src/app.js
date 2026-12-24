import express from 'express';
import items from './routes/items.js';
import loans from './routes/loans.js';
import { errorHandler, httpError } from './errors.js';

const app = express();

app.use(express.json());
app.use('/api/items', items);
app.use('/api/loans', loans);
app.use((req) => {
  throw httpError(404, `No route for ${req.method} ${req.path}`);
});
app.use(errorHandler);

export default app;
