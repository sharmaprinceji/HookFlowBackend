
import type { RequestHandler } from "express";

import { AppError } from "../../../shared/errors/app-errors.js";
import { eventService } from "../services/event.service.js";
import type { CreateEventDTO } from "../dto/create-event.dto.js";

export const ingestEvent: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.apiKeyAuth?.userId;

    if (!userId) {
      throw new AppError(
        "API key authentication required",
        401,
        "API_KEY_AUTH_REQUIRED"
      );
    }

    const result = await eventService.ingestEvent(
      userId,
      req.body as CreateEventDTO
    );

    res.status(201).json({
      success: true,
      message: result.duplicate
        ? "Event already exists"
        : "Event created successfully",
      data: {
        ...result.event,
        duplicate: result.duplicate,
      },
    });
  } catch (error) {
    next(error);
  }
};
