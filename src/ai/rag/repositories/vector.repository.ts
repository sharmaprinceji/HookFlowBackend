
import { qdrantClient, QDRANT_COLLECTION } from "../config/qdrant.config.js";
import type {
  DocumentChunk,
  EmbeddingResult,
} from "../types/rag.types.js";

class VectorRepository {
  private readonly vectorSize = 1536;

  private toQdrantId(id: string): string {
    const hash = id.slice(0, 32);

    return [
      hash.slice(0, 8),
      hash.slice(8, 12),
      hash.slice(12, 16),
      hash.slice(16, 20),
      hash.slice(20, 32),
    ].join("-");
  }

  async upsertChunks(
    chunks: DocumentChunk[],
    embeddings: EmbeddingResult[]
  ): Promise<void> {
    if (chunks.length !== embeddings.length) {
      throw new Error(
        "Chunks and embeddings count must be equal"
      );
    }

    if (chunks.length === 0) {
      return;
    }

    const points = chunks.map((chunk, index) => {
      const embedding = embeddings[index];

      if (!embedding) {
        throw new Error(`Missing embedding for chunk ${chunk.id}`);
      }

      if (embedding.vector.length !== this.vectorSize) {
        throw new Error(
          `Invalid embedding dimension for chunk ${chunk.id}. Expected ${this.vectorSize}, received ${embedding.vector.length}`
        );
      }

      return {
        id: this.toQdrantId(chunk.id),
        vector: embedding.vector,
        payload: {
          chunkId: chunk.id,
          documentId: chunk.documentId,
          title: chunk.title,
          content: chunk.content,
          type: chunk.type,
          source: chunk.source,
          chunkIndex: chunk.chunkIndex,
          ...(chunk.tenantId
            ? { tenantId: chunk.tenantId }
            : {}),
          ...(chunk.tags ? { tags: chunk.tags } : {}),
        },
      };
    });

    await qdrantClient.upsert(QDRANT_COLLECTION, {
      wait: true,
      points,
    });
  }

  async deleteDocument(documentId: string): Promise<void> {
    await qdrantClient.delete(QDRANT_COLLECTION, {
      wait: true,
      filter: {
        must: [
          {
            key: "documentId",
            match: {
              value: documentId,
            },
          },
        ],
      },
    });
  }
}

export const vectorRepository = new VectorRepository();
