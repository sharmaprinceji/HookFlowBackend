
import { Redis } from "ioredis";
import { env } from "./env.js";
import { logger } from "./logger.js";

class RedisManager {
  private client: Redis | null = null;

  connect(): Redis {
    if (this.client) {
      return this.client;
    }

    this.client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      connectTimeout: 10000,
      keepAlive: 10000,

      retryStrategy: (times: number) => {
        if (times > 10) {
          logger.error("Redis retry limit reached");
          return null;
        }

        const delay = Math.min(times * 500, 5000);

        logger.warn(
          { attempt: times, delay },
          "Retrying Redis connection"
        );

        return delay;
      },
    });

    this.registerEvents();

    return this.client;
  }

  private registerEvents(): void {
    if (!this.client) return;

    this.client.on("connect", () => {
      logger.info("Redis connection established");
    });

    this.client.on("ready", () => {
      logger.info("Redis is ready");
    });

    this.client.on("error", (error: Error) => {
      logger.error(
        { err: error },
        "Redis connection error"
      );
    });

    this.client.on("close", () => {
      logger.warn("Redis connection closed");
    });

    this.client.on("reconnecting", () => {
      logger.info("Redis reconnecting");
    });

    this.client.on("end", () => {
      logger.warn("Redis connection ended");
    });
  }

  getClient(): Redis {
    if (!this.client) {
      throw new Error(
        "Redis client not initialized. Call connect() first."
      );
    }

    return this.client;
  }

  isReady(): boolean {
    return this.client?.status === "ready";
  }

  async disconnect(): Promise<void> {
    if (!this.client) return;

    const client = this.client;
    this.client = null;

    try {
      await client.quit();
      logger.info("Redis disconnected successfully");
    } catch (error) {
      logger.error({ err: error }, "Redis disconnection failed");
      client.disconnect();
      throw error;
    }
  }
}

export const redisManager = new RedisManager();
