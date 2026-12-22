

import { qdrantClient, QDRANT_COLLECTION } from "../config/qdrant.config.js";
import { embeddingService } from "../embeddings/embedding.service.js";
import type {
  RagSearchRequest,
  RagSearchResponse,
  RagSearchResult,
} from "../types/rag.types.js";

class RetrievalService {
  async search(
    request: RagSearchRequest
  ): Promise<RagSearchResponse> {
    const query = request.query.trim();

    if (!query) {
      throw new Error("Search query cannot be empty");
    }

    // const embedding = await embeddingService.embedText(query);
    const embedding = await embeddingService.embedText(
      query,
      "RETRIEVAL_QUERY"
    );

    const must: Record<string, unknown>[] = [];

    if (request.type) {
      must.push({
        key: "type",
        match: {
          value: request.type,
        },
      });
    }

    if (request.tenantId) {
      must.push({
        key: "tenantId",
        match: {
          value: request.tenantId,
        },
      });
    }

    const response = await qdrantClient.query(
      QDRANT_COLLECTION,
      {
        query: embedding.vector,
        limit: request.limit ?? 5,
        with_payload: true,
        ...(must.length > 0
          ? {
            filter: {
              must,
            },
          }
          : {}),
      }
    );

    const results: RagSearchResult[] = response.points
      .filter(
        (point) =>
          request.scoreThreshold === undefined ||
          point.score >= request.scoreThreshold
      )
      .map((point) => {
        const payload = point.payload ?? {};

        return {
          chunkId: String(payload.chunkId ?? ""),
          documentId: String(payload.documentId ?? ""),
          title: String(payload.title ?? ""),
          content: String(payload.content ?? ""),
          type: payload.type as RagSearchResult["type"],
          source: String(payload.source ?? ""),
          score: point.score,
          chunkIndex: Number(payload.chunkIndex ?? 0),
          ...(typeof payload.tenantId === "string"
            ? { tenantId: payload.tenantId }
            : {}),
          ...(Array.isArray(payload.tags)
            ? {
              tags: payload.tags.filter(
                (tag): tag is string => typeof tag === "string"
              )
            }
            : {}),
        };
      });

    return {
      query,
      results,
    };
  }
}

export const retrievalService = new RetrievalService();
