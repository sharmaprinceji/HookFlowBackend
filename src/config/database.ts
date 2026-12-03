
import mongoose from "mongoose";
import { env } from "./env";

class Database {
  private isConnected = false;

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    try {
      mongoose.set("strictQuery", true);

      const connection = await mongoose.connect(env.MONGODB_URI, {
        maxPoolSize: 10,
        minPoolSize: 2,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        connectTimeoutMS: 10000,
      });

      this.isConnected = true;

      console.log(
        `MongoDB connected: ${connection.connection.host}`
      );

      this.registerConnectionEvents();
    } catch (error) {
      this.isConnected = false;

      console.error("MongoDB connection failed:", error);

      throw error;
    }
  }

  private registerConnectionEvents(): void {
    mongoose.connection.on("connected", () => {
      console.log("MongoDB connection established");
      this.isConnected = true;
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected");
      this.isConnected = false;
    });

    mongoose.connection.on("error", (error) => {
      console.error("MongoDB runtime error:", error);
    });

    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB reconnected");
      this.isConnected = true;
    });
  }

  async disconnect(): Promise<void> {
    if (!this.isConnected) {
      return;
    }

    try {
      await mongoose.disconnect();
      this.isConnected = false;

      console.log("MongoDB disconnected successfully");
    } catch (error) {
      console.error("MongoDB disconnection failed:", error);
      throw error;
    }
  }

  getConnectionStatus(): boolean {
    return this.isConnected;
  }
}

export const database = new Database();
