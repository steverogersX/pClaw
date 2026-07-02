import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { Config } from "../config";

export const google = createGoogleGenerativeAI({ apiKey: Config.geminiApiKey });
export const model = google(Config.model);
