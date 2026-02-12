import { Ollama } from "ollama";

let ollamaClient: Ollama | null = null;

/**
 * Get or create Ollama client singleton
 */
export function getOllamaClient(): Ollama {
  if (!ollamaClient) {
    const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
    ollamaClient = new Ollama({ host: baseUrl });
  }
  return ollamaClient;
}

/**
 * Check if Ollama service is available
 */
export async function checkOllamaConnection(): Promise<boolean> {
  try {
    const client = getOllamaClient();
    await client.list();
    return true;
  } catch (error) {
    console.error("Ollama connection check failed:", error);
    return false;
  }
}

/**
 * Get the configured model name
 */
export function getModelName(): string {
  return process.env.OLLAMA_MODEL || "llama3.2";
}

/**
 * Check if a specific model is available
 */
export async function isModelAvailable(modelName?: string): Promise<boolean> {
  try {
    const client = getOllamaClient();
    const models = await client.list();
    const targetModel = modelName || getModelName();
    return models.models.some(
      (m) => m.name === targetModel || m.name.startsWith(targetModel),
    );
  } catch (error) {
    console.error("Error checking model availability:", error);
    return false;
  }
}
