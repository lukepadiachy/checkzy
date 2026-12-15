/** Separate from LlmService so Lite mode can have embeddings without an LLM. */
export interface EmbeddingService {
  embed(texts: readonly string[]): Promise<readonly Float32Array[]>;
}
