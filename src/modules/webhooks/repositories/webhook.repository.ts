
import { Types } from "mongoose";
import {
  WebhookModel,
  WebhookStatus,
  type WebhookDocument,
  type IWebhook,
} from "../models/webhook.model.js";

export class WebhookRepository {
  async create(
    data: Partial<IWebhook>
  ): Promise<WebhookDocument> {
    return WebhookModel.create(data);
  }

  async findById(
    webhookId: string,
    userId: string
  ): Promise<WebhookDocument | null> {
    if (!Types.ObjectId.isValid(webhookId)) {
      return null;
    }

    return WebhookModel.findOne({
      _id: new Types.ObjectId(webhookId),
      userId: new Types.ObjectId(userId),
    }).exec();
  }

  async findByIdWithSecret(
    webhookId: string,
    userId: string
  ): Promise<WebhookDocument | null> {
    if (
      !Types.ObjectId.isValid(webhookId) ||
      !Types.ObjectId.isValid(userId)
    ) {
      return null;
    }

    return WebhookModel.findOne({
      _id: new Types.ObjectId(webhookId),
      userId: new Types.ObjectId(userId),
    })
      .select("+secretEncrypted")
      .exec();
  }

  async findAllByUser(
    userId: string,
    page: number,
    limit: number
  ) {
    const filter = {
      userId: new Types.ObjectId(userId),
    };

    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      WebhookModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),

      WebhookModel.countDocuments(filter).exec(),
    ]);

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async update(
    webhookId: string,
    userId: string,
    updateData: Partial<IWebhook>
  ): Promise<WebhookDocument | null> {
    if (
      !Types.ObjectId.isValid(webhookId) ||
      !Types.ObjectId.isValid(userId)
    ) {
      return null;
    }

    return WebhookModel.findOneAndUpdate(
      {
        _id: new Types.ObjectId(webhookId),
        userId: new Types.ObjectId(userId),
      },
      {
        $set: updateData,
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    ).exec();
  }

  async delete(
    webhookId: string,
    userId: string
  ): Promise<boolean> {
    if (
      !Types.ObjectId.isValid(webhookId) ||
      !Types.ObjectId.isValid(userId)
    ) {
      return false;
    }

    const result = await WebhookModel.deleteOne({
      _id: new Types.ObjectId(webhookId),
      userId: new Types.ObjectId(userId),
    }).exec();

    return result.deletedCount === 1;
  }

  async findActiveByEvent(
    userId: string,
    eventName: string
  ): Promise<WebhookDocument[]> {
    if (!Types.ObjectId.isValid(userId)) {
      return [];
    }

    return WebhookModel.find({
      userId: new Types.ObjectId(userId),
      status: WebhookStatus.ACTIVE,
      events: eventName,
    }).exec();
  }
}

export const webhookRepository = new WebhookRepository();
