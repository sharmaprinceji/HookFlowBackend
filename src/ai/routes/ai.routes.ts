
import { Router } from "express";

import { authenticate } from "../../shared/middleware/auth.middleware.js";
import { aiController } from "../controllers/ai.controller.js";

const router = Router();

// Authentication for all AI routes
router.use(authenticate);

// AI Agent
router.post("/ask", aiController.ask);

router.post("/ask/stream", aiController.askStream);

// Conversation Management
router.get("/conversations", aiController.listConversations);

router.get("/conversations/:id", aiController.getConversation);

router.patch("/conversations/:id", aiController.renameConversation);

router.delete("/conversations/:id", aiController.deleteConversation);

export default router;
