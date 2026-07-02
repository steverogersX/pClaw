import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createMistral } from "@ai-sdk/mistral";
import type { LanguageModelV1 } from "ai";
import { Config } from "../config";

const google = createGoogleGenerativeAI({ apiKey: Config.geminiApiKey });

export function primaryModel(): LanguageModelV1 {
  return google(Config.model);
}

export function fallbackModel(): LanguageModelV1 | null {
  if (!Config.mistralApiKey) return null;
  const mistral = createMistral({ apiKey: Config.mistralApiKey });
  return mistral(Config.mistralModel);
}
