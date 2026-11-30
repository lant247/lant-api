import { Router } from "express";
import rate_limit from "express-rate-limit";
import { track_receipt } from "../controllers/tracking_controller.js";

const router = Router();

const track_limiter = rate_limit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.get("/track/:code", track_limiter, track_receipt);

export default router;
