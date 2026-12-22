
import "dotenv/config";

import { retrievalService } from "../retrieval/retrieval.service.js";

const main = async (): Promise<void> => {
  try {
    console.log("[RAG] Testing semantic retrieval...");

    const response = await retrievalService.search({
      query: "Why can a webhook delivery fail?",
      limit: 3,
      scoreThreshold: 0,
    });

    console.log("\nQuery:", response.query);
    console.log("Results found:", response.results.length);

    for (const [index, result] of response.results.entries()) {
      console.log(`\n--- Result ${index + 1} ---`);
      console.log("Title:", result.title);
      console.log("Source:", result.source);
      console.log("Score:", result.score);
      console.log("Content:", result.content);
    }
  } catch (error) {
    console.error("[RAG] Retrieval test failed:", error);
    process.exitCode = 1;
  }
};

void main();
