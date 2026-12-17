
import { Router } from "express";

import { userController } from "../controllers/user.controller.js";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";

const router = Router();

// All user profile routes require authentication.
router.use(authenticate);

router.get("/me", userController.getMyProfile);
router.patch("/me", userController.updateMyProfile);

export default router;
