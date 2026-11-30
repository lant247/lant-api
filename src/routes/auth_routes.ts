import { Router } from "express";
import rate_limit from "express-rate-limit";
import { login, logout, refresh } from "../controllers/auth_controller.js";
import { require_admin } from "../middleware/auth.js";
const router = Router();

const login_limiter = rate_limit({
  windowMs: 900_000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post("/login", login_limiter, login);
router.post("/refresh", refresh);
router.post("/logout", logout);
router.get("/me", require_admin, (_req, res) =>
  res.json({ authenticated: true }),
);

export default router;
