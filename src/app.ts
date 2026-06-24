import express, { Request, Response } from 'express';

import cors from 'cors';
import userRoutes from './routes/user.routes';
import analyticsRoutes from './routes/analytics.routes'
import incomeEventRoutes from './routes/income-event.routes';
import reportRoutes from "./routes/report.routes";

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send("good");
});


app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use("/api/income-events", incomeEventRoutes);
app.use("/api/reports", reportRoutes);



export default app;

