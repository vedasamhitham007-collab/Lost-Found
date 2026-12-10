import { GoogleGenerativeAI, type Part } from "@google/generative-ai";
import type { ZodType, ZodTypeDef } from "zod";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";

export interface ImageInputPart {
  url?: string;
  base64?: string;
  mimeType?: string;
}

export interface StructuredPromptInput<T> {
  systemPrompt: string;
  userPrompt: string;
  images?: ImageInputPart[];
  schema: ZodType<T, ZodTypeDef, unknown>;
  maxRetries?: number;
  temperature?: number;
}

export interface TextPromptInput {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
}

export interface AiProvider {
  generateStructuredJson<T>(input: StructuredPromptInput<T>): Promise<T>;
  generateText(input: TextPromptInput): Promise<string>;
  embedText(text: string): Promise<number[] | null>;
}

async function resolveImageParts(images: ImageInputPart[] = []): Promise<Part[]> {
  const parts: Part[] = [];
  for (const img of images.slice(0, 3)) {
    if (img.base64 && img.mimeType) {
      parts.push({
        inlineData: {
          data: img.base64,
          mimeType: img.mimeType,
        },
      });
      continue;
    }
    if (img.url) {
      try {
        const res = await fetch(img.url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const contentType = res.headers.get("content-type") ?? "image/jpeg";
        if (!contentType.startsWith("image/")) continue;
        const arrayBuffer = await res.arrayBuffer();
        if (arrayBuffer.byteLength > 5 * 1024 * 1024) continue;
        parts.push({
          inlineData: {
            data: Buffer.from(arrayBuffer).toString("base64"),
            mimeType: contentType.split(";")[0] ?? "image/jpeg",
          },
        });
      } catch {
        // Ignore unreachable image URLs so text analysis can still proceed
      }
    }
  }
  return parts;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

class GeminiAiProvider implements AiProvider {
  private getClient() {
    const { geminiApiKey } = getServerEnv();
    if (!isGeminiConfigured()) {
      throw new Error("GEMINI_API_KEY is not configured");
    }
    return new GoogleGenerativeAI(geminiApiKey);
  }

  async generateStructuredJson<T>({
    systemPrompt,
    userPrompt,
    images = [],
    schema,
    maxRetries = 2,
    temperature = 0.2,
  }: StructuredPromptInput<T>): Promise<T> {
    const client = this.getClient();
    const { geminiModel } = getServerEnv();
    const model = client.getGenerativeModel({
      model: geminiModel,
      systemInstruction: systemPrompt,
      generationConfig: {
        responseMimeType: "application/json",
        temperature,
      },
    });

    const imageParts = await resolveImageParts(images);
    let lastError = "Unknown JSON validation error";
    let promptText = userPrompt;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        const contents: Array<string | Part> = [...imageParts, promptText];
        const result = await model.generateContent(contents);
        const text = result.response.text();
        const parsed = JSON.parse(stripJsonFences(text)) as unknown;
        const validated = schema.safeParse(parsed);
        if (validated.success) {
          return validated.data;
        }
        lastError = validated.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }

      promptText = `${userPrompt}\n\nIMPORTANT: Your previous response was invalid (${lastError}). Return ONLY valid JSON matching the exact schema.`;
    }

    throw new Error(`Structured JSON failed after retries: ${lastError}`);
  }

  async generateText({
    systemPrompt,
    userPrompt,
    temperature = 0.4,
  }: TextPromptInput): Promise<string> {
    const client = this.getClient();
    const { geminiModel } = getServerEnv();
    const model = client.getGenerativeModel({
      model: geminiModel,
      systemInstruction: systemPrompt,
      generationConfig: { temperature },
    });
    const result = await model.generateContent(userPrompt);
    return result.response.text().trim();
  }

  async embedText(text: string): Promise<number[] | null> {
    const cleaned = text.trim();
    if (!cleaned || !isGeminiConfigured()) return null;

    const client = this.getClient();
    const { geminiEmbeddingModel } = getServerEnv();
    const candidateModels = Array.from(
      new Set([geminiEmbeddingModel, "gemini-embedding-001"])
    );

    for (const modelName of candidateModels) {
      try {
        const model = client.getGenerativeModel({ model: modelName });
        const requestPayload = {
          content: { role: "user", parts: [{ text: cleaned }] },
          outputDimensionality: 768,
        } as Parameters<typeof model.embedContent>[0];
        const res = await model.embedContent(requestPayload);
        const values = res.embedding?.values;
        if (values && values.length === 768) {
          return values;
        }
      } catch {
        // Try next candidate embedding model
      }
    }
    return null;
  }
}

export function getAiClient(): AiProvider {
  const { aiProvider } = getServerEnv();
  switch (aiProvider) {
    case "gemini":
    default:
      return new GeminiAiProvider();
  }
}

export function formatVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}
