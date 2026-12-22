
import { ragService } from "./rag.service.js";

interface RagContextRequest {
  query: string;
  tenantId?: string;
  limit?: number;
  scoreThreshold?: number;
}

interface RagContextSource {
  title: string;
  source: string;
  score: number;
}

interface RagContextResponse {
  context: string;
  sources: RagContextSource[];
  hasContext: boolean;
}

class RagContextService {
  async buildContext(
    request: RagContextRequest
  ): Promise<RagContextResponse> {
    const response = await ragService.searchKnowledge({
      query: request.query,
      limit: request.limit ?? 5,
      scoreThreshold: request.scoreThreshold ?? 0.65,
      ...(request.tenantId
        ? { tenantId: request.tenantId }
        : {}),
    });

    if (response.results.length === 0) {
      return {
        context: "",
        sources: [],
        hasContext: false,
      };
    }

    const sources: RagContextSource[] = response.results.map(
      (result) => ({
        title: result.title,
        source: result.source,
        score: result.score,
      })
    );

    const context = response.results
      .map(
        (result, index) => `
[Source ${index + 1}]
Title: ${result.title}
Reference: ${result.source}
Content:
${result.content}
`
      )
      .join("\n");

    return {
      context: context.trim(),
      sources,
      hasContext: true,
    };
  }
}

export const ragContextService = new RagContextService();
