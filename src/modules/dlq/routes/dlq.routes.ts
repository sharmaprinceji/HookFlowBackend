
import { Router } from "express";

import { authenticate } from "../../../shared/middleware/auth.middleware.js";
import { dlqController } from "../controllers/dlq.controller.js";

const router = Router();

router.use(authenticate);

router.get(
    "/",
    dlqController.getDeadLetters.bind(dlqController),
);

router.get(
    "/:id",
    dlqController.getDeadLetterById.bind(dlqController),
);

router.post(
    "/:id/replay",
    dlqController.replayDeadLetter.bind(dlqController)
);

export default router;
