import { Router } from "express";
import { createIncomeEventController } from "../controllers/income-event.controller";

const router = Router();

router.post("/", createIncomeEventController);

export default router;