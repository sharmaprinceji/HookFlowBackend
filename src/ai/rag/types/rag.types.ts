
export type RagDocumentType =
  | "documentation"
  | "troubleshooting";

export interface RagDocument {
  id: string;
  title: string;
  content: string;
  type: RagDocumentType;
  source: string;
  tenantId?: string;
  tags?: string[];
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  title: string;
  content: string;
  type: RagDocumentType;
  source: string;
  chunkIndex: number;
  tenantId?: string;
  tags?: string[];
}

export interface EmbeddingResult {
  model: string;
  vector: number[];
  tokenUsage?: number;
}

export interface RagSearchRequest {
  query: string;
  limit?: number;
  scoreThreshold?: number;
  type?: RagDocumentType;
  tenantId?: string;
}

export interface RagSearchResult {
  chunkId: string;
  documentId: string;
  title: string;
  content: string;
  type: RagDocumentType;
  source: string;
  score: number;
  chunkIndex: number;
  tenantId?: string;
  tags?: string[];
}

export interface RagSearchResponse {
  query: string;
  results: RagSearchResult[];
}
