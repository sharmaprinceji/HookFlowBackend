
import "dotenv/config";

import { initializeQdrantCollection } from "../config/qdrant.config.js";
import { ragService } from "../services/rag.service.js";

const main = async (): Promise<void> => {
  try {
    console.log("[RAG] Initializing Qdrant collection...");

    await initializeQdrantCollection();

    console.log("[RAG] Starting knowledge ingestion...");

    const result = await ragService.ingestDocuments();

    console.log("[RAG] Ingestion completed successfully.");
    console.log(`[RAG] Documents: ${result.documents}`);
    console.log(`[RAG] Chunks: ${result.chunks}`);
  } catch (error) {
    console.error("[RAG] Ingestion failed:", error);
    process.exitCode = 1;
  }
};

void main();
