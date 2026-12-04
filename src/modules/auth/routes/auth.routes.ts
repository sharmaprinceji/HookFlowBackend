
import { Router } from "express";
import { authController } from "../controllers/auth.controller";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";


const router = Router();

router.post("/register", authController.register);
router.post("/login",authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.get("/protected-test", authenticate, (req, res) => {
  res.status(200).json({
    success: true,
    message: "Authentication successful",
    user: req.user,
  });
});

export default router;
