
import { createHash } from "node:crypto";
import type {
  DocumentChunk,
  RagDocument,
} from "../types/rag.types.js";

class DocumentChunker {
  private readonly chunkSize = 1000;
  private readonly chunkOverlap = 150;

  chunkDocument(document: RagDocument): DocumentChunk[] {
    const content = document.content.trim();

    if (!content) {
      return [];
    }

    const chunks: DocumentChunk[] = [];
    let start = 0;
    let chunkIndex = 0;

    while (start < content.length) {
      let end = Math.min(start + this.chunkSize, content.length);

      if (end < content.length) {
        const lastSpace = content.lastIndexOf(" ", end);

        if (lastSpace > start) {
          end = lastSpace;
        }
      }

      const chunkContent = content.slice(start, end).trim();

      if (chunkContent) {
        const chunkId = createHash("sha256")
          .update(`${document.id}:${chunkIndex}`)
          .digest("hex");

        chunks.push({
          id: chunkId,
          documentId: document.id,
          title: document.title,
          content: chunkContent,
          type: document.type,
          source: document.source,
          chunkIndex,
          tenantId: document.tenantId,
          tags: document.tags,
        });

        chunkIndex++;
      }

      if (end >= content.length) {
        break;
      }

      start = Math.max(start + 1, end - this.chunkOverlap);
    }

    return chunks;
  }

  chunkDocuments(documents: RagDocument[]): DocumentChunk[] {
    return documents.flatMap((document) =>
      this.chunkDocument(document)
    );
  }
}

export const documentChunker = new DocumentChunker();
