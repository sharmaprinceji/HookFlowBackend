
import { documentLoader } from "../ingestion/document-loader.js";
import { documentChunker } from "../ingestion/document-chunker.js";
import { embeddingService } from "../embeddings/embedding.service.js";
import { vectorRepository } from "../repositories/vector.repository.js";
import { retrievalService } from "../retrieval/retrieval.service.js";
import { initializeQdrantCollection } from "../config/qdrant.config.js";

import type {
  RagDocument,
  RagSearchRequest,
  RagSearchResponse,
} from "../types/rag.types.js";

class RagService {
  async ingestDocuments(
    documents?: RagDocument[]
  ): Promise<{ documents: number; chunks: number }> {
    // Ensure the Qdrant collection exists before inserting vectors.
    await initializeQdrantCollection();

    const sourceDocuments =
      documents ?? documentLoader.loadDocuments();

    const chunks =
      documentChunker.chunkDocuments(sourceDocuments);

    if (chunks.length === 0) {
      return {
        documents: sourceDocuments.length,
        chunks: 0,
      };
    }

    const embeddings = await embeddingService.embedTexts(
      chunks.map((chunk) => chunk.content)
    );

    await vectorRepository.upsertChunks(chunks, embeddings);

    return {
      documents: sourceDocuments.length,
      chunks: chunks.length,
    };
  }

  async searchKnowledge(
    request: RagSearchRequest
  ): Promise<RagSearchResponse> {
    return retrievalService.search(request);
  }
}

export const ragService = new RagService();
