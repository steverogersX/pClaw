export const Config = {
  model: process.env.AGENT_MODEL ?? "gemini-2.5-flash",
  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  mistralApiKey: process.env.MISTRAL_API_KEY ?? "",
  mistralModel: process.env.MISTRAL_MODEL ?? "mistral-small-latest",
  bridgeUrl: process.env.BRIDGE_URL ?? "http://127.0.0.1:8765",
  screenpipeUrl: process.env.SCREENPIPE_URL ?? "http://localhost:3030",
  screenpipeApiKey: process.env.SCREENPIPE_API_KEY ?? "",
  contextWindow: Number(process.env.AGENT_CONTEXT_WINDOW ?? 1_000_000),
  compactionBuffer: Number(process.env.AGENT_COMPACTION_BUFFER ?? 20_000),
};
