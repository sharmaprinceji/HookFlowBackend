
import { Router } from "express";

import { authenticateApiKey } from "../../api-keys/middleware/api-key-auth.middleware.js";
import { validate } from "../../../shared/middleware/validate.middleware.js";

import { ingestEvent } from "../controllers/event.controller.js";
import { createEventSchema } from "../dto/create-event.dto.js";

const router = Router();

// All event ingestion requests require a valid API key.
router.use(authenticateApiKey);

// POST /api/v1/events
router.post(
  "/",
  validate(createEventSchema),
  ingestEvent
);

export default router;
