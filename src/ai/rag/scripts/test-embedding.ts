
import "dotenv/config";

import { embeddingService } from "../embeddings/embedding.service.js";

const main = async (): Promise<void> => {
  try {
    console.log("[RAG] Testing Gemini embeddings...");

    const result = await embeddingService.embedText(
      "HookFlow is a webhook management platform.",
      "RETRIEVAL_DOCUMENT"
    );

    console.log("[RAG] Embedding generated successfully.");
    console.log("Model:", result.model);
    console.log("Dimensions:", result.vector.length);
    console.log(
      "Sample values:",
      result.vector.slice(0, 5)
    );
  } catch (error) {
    console.error("[RAG] Embedding test failed:", error);
    process.exitCode = 1;
  }
};

void main();
