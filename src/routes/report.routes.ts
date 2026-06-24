import { Router } from "express";
import {
  createReportController,
  getReportController,
} from "../controllers/report.controller";

const router = Router();

router.post("/", createReportController);
router.get("/:id", getReportController);

export default router;