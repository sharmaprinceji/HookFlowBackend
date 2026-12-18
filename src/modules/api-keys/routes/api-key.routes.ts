
import { Router } from "express";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { validate } from "../../../shared/middleware/validate.middleware.js";

import { createApiKeySchema } from "../dto/create-api-key.dto.js";
import { apiKeyController } from "../controllers/api-key.controller.js";

const router = Router();

// All management routes require JWT authentication.
router.use(authenticate);

// Create API key
router.post(
  "/",
  validate(createApiKeySchema),
  apiKeyController.createApiKey
);

// List API keys
router.get(
  "/",
  apiKeyController.getApiKeys
);

// Revoke API key
router.delete(
  "/:id",
  apiKeyController.revokeApiKey
);

export default router;

