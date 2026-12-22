
import { QdrantClient } from "@qdrant/js-client-rest";

const qdrantUrl = process.env.QDRANT_URL;

if (!qdrantUrl) {
  throw new Error("QDRANT_URL is not configured");
}

export const QDRANT_COLLECTION =
  process.env.QDRANT_COLLECTION ?? "hookflow_knowledge";

export const qdrantClient = new QdrantClient({
  url: qdrantUrl,
});

export const initializeQdrantCollection = async (): Promise<void> => {
  const collections = await qdrantClient.getCollections();

  const collectionExists = collections.collections.some(
    (collection) => collection.name === QDRANT_COLLECTION
  );

  if (collectionExists) {
    return;
  }

  await qdrantClient.createCollection(QDRANT_COLLECTION, {
    vectors: {
      size: 1536,
      distance: "Cosine",
    },
  });
};
