
import { Router } from "express";

import { userController } from "../controllers/user.controller.js";
import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { authorize } from "../../../shared/middleware/authorize.middleware.js";
import { UserRole } from "../models/user.model.js";

const router = Router();

// All user profile routes require authentication.
router.use(authenticate);

router.get("/me", userController.getMyProfile);
router.patch("/me", userController.updateMyProfile);
router.get(
  "/",
  authorize(UserRole.ADMIN),
  userController.listUsers
);
router.patch(
  "/:id/status",
  authorize(UserRole.ADMIN),
  userController.updateUserStatus
);
router.patch(
  "/me/change-password",
  userController.changePassword
);

router.delete(
  "/me",
  userController.deactivateMyAccount
);
router.get(
  "/:id",
  authorize(UserRole.ADMIN),
  userController.getUserById
);

router.delete(
  "/:id",
  authorize(UserRole.ADMIN),
  userController.deleteUser
);

router.patch(
  "/:id/role",
  authorize(UserRole.ADMIN),
  userController.updateUserRole
);

export default router;
