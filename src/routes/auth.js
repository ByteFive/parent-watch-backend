
import { Router } from "express";

import {
  register,
  login,
  logout,
  me,
} from "../controllers/authController.js";

import { requireAuth } from "../middlewares/auth.js";
import { requireTrustedOrigin } from "../middlewares/requireTrustedOrigin.js";

const router = Router();

router.post("/register", requireTrustedOrigin, register);
router.post("/login", requireTrustedOrigin, login);
router.post("/logout", requireTrustedOrigin, logout);

router.get("/me", requireAuth, me);

export default router;
