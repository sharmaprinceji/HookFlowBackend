
import { Router } from "express";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { authorize } from "../../../shared/middleware/authorize.middleware.js";
import { UserRole } from "../models/user.model.js";

import { auditLogController } from "../controllers/audit-log.controller.js";

const router = Router();

router.use(authenticate);
router.use(authorize(UserRole.ADMIN));

router.get("/", auditLogController.list);
router.get("/:id", auditLogController.getById);

export default router;
