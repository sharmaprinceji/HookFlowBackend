
import Redis from "ioredis";
import { env } from "./env";

class RedisManager {
  private client: Redis | null = null;

  connect(): Redis {
    if (this.client) {
      return this.client;
    }

    this.client = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,

      retryStrategy: (times: number) => {
        if (times > 10) {
          console.error("Redis retry limit reached");
          return null;
        }

        const delay = Math.min(times * 500, 5000);

        console.log(
          `Retrying Redis connection in ${delay}ms`
        );

        return delay;
      },

      connectTimeout: 10000,
      keepAlive: 10000,
    });

    this.registerEvents();

    return this.client;
  }

  private registerEvents(): void {
    if (!this.client) return;

    this.client.on("connect", () => {
      console.log("Redis connection established");
    });

    this.client.on("ready", () => {
      console.log("Redis is ready");
    });

    this.client.on("error", (error: Error) => {
      console.error("Redis connection error:", error.message);
    });

    this.client.on("close", () => {
      console.warn("Redis connection closed");
    });

    this.client.on("reconnecting", () => {
      console.log("Redis reconnecting...");
    });

    this.client.on("end", () => {
      console.warn("Redis connection ended");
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

    try {
      await this.client.quit();

      this.client = null;

      console.log("Redis disconnected successfully");
    } catch (error) {
      console.error("Redis disconnection failed:", error);

      this.client.disconnect();
      this.client = null;

      throw error;
    }
  }
}

export const redisManager = new RedisManager();
