import express from 'express';
import routes from './api/routes/index.js';
import { errorHandler, notFoundHandler } from './api/middlewares/errorHandler.js';

const app = express();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.use('/', routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
