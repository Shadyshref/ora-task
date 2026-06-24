import { Router } from "express";
import {
  getAllHourlyRegistrationsController,
  getHourlyRegistrationController,
  getIncomeTiersController,
  getSummaryController,
} from "../controllers/analytics.controller";

const router = Router();

router.get("/hourly-registrations", getHourlyRegistrationController);
router.get("/hourly-registrations/all", getAllHourlyRegistrationsController);
router.get("/summary", getSummaryController);
router.get("/income-tiers", getIncomeTiersController);

export default router;