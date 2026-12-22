
// import OpenAI from "openai";
// import type { EmbeddingResult } from "../types/rag.types.js";

// class EmbeddingService {
//   private client: OpenAI | null = null;

//   private readonly model =
//     process.env.OPENAI_EMBEDDING_MODEL ??
//     "text-embedding-3-small";

//   private getClient(): OpenAI {
//     if (this.client) {
//       return this.client;
//     }

//     const apiKey = process.env.OPENAI_API_KEY;

//     if (!apiKey) {
//       throw new Error("OPENAI_API_KEY is not configured");
//     }

//     this.client = new OpenAI({
//       apiKey,
//     });

//     return this.client;
//   }

//   async embedText(text: string): Promise<EmbeddingResult> {
//     const results = await this.embedTexts([text]);

//     const result = results[0];

//     if (!result) {
//       throw new Error("Failed to generate embedding");
//     }

//     return result;
//   }

//   async embedTexts(
//     texts: string[]
//   ): Promise<EmbeddingResult[]> {
//     if (texts.length === 0) {
//       return [];
//     }

//     if (texts.some((text) => !text.trim())) {
//       throw new Error("Embedding input cannot be empty");
//     }

//     const response = await this.getClient().embeddings.create({
//       model: this.model,
//       input: texts,
//       encoding_format: "float",
//     });

//     const sortedData = [...response.data].sort(
//       (a, b) => a.index - b.index
//     );

//     return sortedData.map((item) => ({
//       model: this.model,
//       vector: item.embedding,
//       tokenUsage: response.usage.prompt_tokens,
//     }));
//   }
// }

// export const embeddingService = new EmbeddingService();

//--------------------------geminai embeding-------------------


import { GoogleGenAI } from "@google/genai";
import type { EmbeddingResult } from "../types/rag.types.js";

type EmbeddingTask =
  | "RETRIEVAL_DOCUMENT"
  | "RETRIEVAL_QUERY";

class EmbeddingService {
  private client: GoogleGenAI | null = null;

  private readonly model =
    process.env.GEMINI_EMBEDDING_MODEL ??
    "gemini-embedding-001";

  private readonly dimensions = 1536;

  private getClient(): GoogleGenAI {
    if (this.client) {
      return this.client;
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    this.client = new GoogleGenAI({ apiKey });

    return this.client;
  }

  async embedText(
    text: string,
    taskType: EmbeddingTask = "RETRIEVAL_QUERY"
  ): Promise<EmbeddingResult> {
    const results = await this.embedTexts(
      [text],
      taskType
    );

    const result = results[0];

    if (!result) {
      throw new Error("Failed to generate embedding");
    }

    return result;
  }

  async embedTexts(
    texts: string[],
    taskType: EmbeddingTask = "RETRIEVAL_DOCUMENT"
  ): Promise<EmbeddingResult[]> {
    if (texts.length === 0) {
      return [];
    }

    if (texts.some((text) => !text.trim())) {
      throw new Error("Embedding input cannot be empty");
    }

    const response = await this.getClient().models.embedContent({
      model: this.model,
      contents: texts,
      config: {
        taskType,
        outputDimensionality: this.dimensions,
      },
    });

    if (!response.embeddings ||
        response.embeddings.length !== texts.length) {
      throw new Error("Incomplete embedding response from Gemini");
    }

    return response.embeddings.map((item) => {
      if (!item.values || item.values.length !== this.dimensions) {
        throw new Error("Invalid embedding dimensions from Gemini");
      }

      return {
        model: this.model,
        vector: item.values,
      };
    });
  }
}

export const embeddingService = new EmbeddingService();

