import "server-only";
export interface DetailingAssistant {
  draftReply(
    input: { question: string; serviceDescription: string },
    signal?: AbortSignal,
  ): Promise<{ text: string }>;
}
export function aiConfig() {
  const {
    AI_API_URL: endpoint,
    AI_API_KEY: key,
    AI_MODEL: model,
  } = process.env;
  return endpoint && key && model ? { endpoint, key, model } : null;
}
