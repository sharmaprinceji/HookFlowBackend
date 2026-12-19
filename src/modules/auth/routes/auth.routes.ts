
import { Router } from "express";

import { authController } from "../controllers/auth.controller.js";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";

import {
  loginRateLimiter,
  registerRateLimiter,
  refreshRateLimiter,
} from "../../../shared/middleware/auth-rate-limit.middleware.js";

const router = Router();

// Public authentication routes
router.post(
  "/register",
  registerRateLimiter,
  authController.register
);

router.post(
  "/login",
  loginRateLimiter,
  authController.login
);

router.post(
  "/refresh",
  refreshRateLimiter,
  authController.refresh
);

// Protected authentication routes
router.post(
  "/logout",
  authenticate,
  authController.logout
);

router.post(
  "/logout-all",
  authenticate,
  authController.logoutAll
);

router.get(
  "/protected-test",
  authenticate,
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "Protected route accessed successfully",
      user: req.user,
    });
  }
);

export default router;
