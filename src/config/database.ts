
import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

class Database {
  private eventsRegistered = false;

  async connect(): Promise<void> {
    if (mongoose.connection.readyState === 1) {
      logger.info("MongoDB is already connected");
      return;
    }

    try {
      mongoose.set("strictQuery", true);

      this.registerConnectionEvents();

      await mongoose.connect(env.MONGODB_URI, {
        maxPoolSize: 10,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
      });

      logger.info(
        { host: mongoose.connection.host },
        "MongoDB connected successfully"
      );
    } catch (error) {
      logger.error(
        { err: error },
        "MongoDB connection failed"
      );

      throw error;
    }
  }

  private registerConnectionEvents(): void {
    if (this.eventsRegistered) return;

    this.eventsRegistered = true;

    mongoose.connection.on("connected", () => {
      logger.info("MongoDB connection established");
    });

    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected");
    });

    mongoose.connection.on("error", (error: Error) => {
      logger.error(
        { err: error },
        "MongoDB runtime error"
      );
    });

    mongoose.connection.on("reconnected", () => {
      logger.info("MongoDB reconnected");
    });
  }

  async disconnect(): Promise<void> {
    if (mongoose.connection.readyState === 0) {
      return;
    }

    try {
      await mongoose.disconnect();

      logger.info("MongoDB disconnected successfully");
    } catch (error) {
      logger.error(
        { err: error },
        "MongoDB disconnection failed"
      );

      throw error;
    }
  }

  getConnectionStatus(): boolean {
    return mongoose.connection.readyState === 1;
  }
}

export const database = new Database();
