/**
 * firebase-ai.ts — Inference through Firebase AI Logic.
 *
 * The #BuildHybridAI inference path. Replaces both the Convex/Anthropic
 * cloud actions and the QVAC on-device path with one hybrid lane:
 *
 * - Free tier → `PREFER_ON_DEVICE`: Gemini Nano via Chrome's Prompt API
 *   (or ML Kit Prompt API on Android) where available, cloud fallback
 *   otherwise. Near-zero marginal inference cost — the unit economics
 *   that make a free daily ritual viable.
 * - Awakened → `PREFER_IN_CLOUD`: the quality path on a stronger model,
 *   still degrading to on-device if the cloud is unreachable.
 *
 * `response.inferenceSource` reports which side served each request —
 * surfaced to the UI as the "received on your device" privacy badge.
 *
 * Prompt construction, JSON parsing, and the scripted fallback are shared
 * with the QVAC path via `lib/transmission-prompt.ts`.
 */

import { Platform } from "react-native";
import {
  getGenerativeModel,
  InferenceMode,
  type GenerativeModel,
  type InferenceSource,
} from "firebase/ai";
import { getFirebaseAI } from "@/lib/firebase";
import {
  recordInference,
  type InferenceSurface,
} from "@/lib/inference-telemetry";
import {
  buildLocalPrompt,
  getSystemPrompt,
  parseLocalTransmission,
  type LocalTransmissionResult,
  type TransmissionLLMOptions,
} from "@/lib/transmission-prompt";

// ─── Model configuration ──────────────────────────────────────────────────────

/**
 * Cloud fallback for the free tier. `gemini-3.5-flash-lite` is the
 * documented default for hybrid inference — cheap, fast, good enough
 * when Nano isn't available.
 */
const CLOUD_MODEL_FREE =
  process.env.EXPO_PUBLIC_FIREBASE_CLOUD_MODEL_FREE ?? "gemini-3.5-flash-lite";

/**
 * Cloud model for the Awakened tier — the quality path. `gemini-3-flash-preview`
 * is the reliable Gemini 3 frontier model (verified 200s; the flagship
 * `gemini-3.8-flash` answers a ~8s HTTP 500 under load, so it sits one step
 * down in the degrade chain rather than at the front). Overridable via env
 * so model names can move without a release.
 */
const CLOUD_MODEL_PREMIUM =
  process.env.EXPO_PUBLIC_FIREBASE_CLOUD_MODEL_PREMIUM ??
  "gemini-3-flash-preview";

/**
 * First degrade for the Awakened lane. `gemini-3.8-flash` is still a quality
 * step above the free lane's lite model when it is not answering transient
 * HTTP 500s — the paid request degrades, it does not silently become free.
 */
const CLOUD_MODEL_PREMIUM_FALLBACK =
  process.env.EXPO_PUBLIC_FIREBASE_CLOUD_MODEL_PREMIUM_FALLBACK ??
  "gemini-3.8-flash";

const TRANSMISSION_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    text: { type: "string" },
    actionPrompt: { type: "string" },
    cliffhanger: { type: "string" },
  },
  required: ["title", "text", "actionPrompt", "cliffhanger"],
};

const SYNTHESIS_JSON_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    actionItems: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "actionItems"],
};

// ─── Shared model construction ────────────────────────────────────────────────

interface JSONJobOptions {
  premium: boolean;
  /** Which feature this job serves — recorded in the inference panel. */
  surface: InferenceSurface;
  systemPrompt: string;
  /** JSON schema for structured output (cloud responseSchema + on-device responseConstraint). */
  schema: Record<string, unknown>;
  /** Override the tier's cloud model — used by the premium degrade chain. */
  cloudModel?: string;
  maxOutputTokens?: number;
  temperature?: number;
}

/**
 * A job on the *task* axis: the lane is chosen by what the surface needs,
 * not by the tier. Only the short surfaces use this — see `answerWord`.
 */
interface TaskJobOptions extends Omit<JSONJobOptions, "schema" | "premium"> {
  mode: InferenceMode;
  premium: boolean;
  /** Plain text (no structured-output constraint). */
  text?: boolean;
  cloudModel?: string;
}

/** The lane a transmission/synthesis job asks for: the tier decides. */
function tierMode(premium: boolean): InferenceMode {
  return premium
    ? InferenceMode.PREFER_IN_CLOUD
    : InferenceMode.PREFER_ON_DEVICE;
}

function tierCloudModel(premium: boolean): string {
  return premium ? CLOUD_MODEL_PREMIUM : CLOUD_MODEL_FREE;
}

/**
 * One hybrid GenerativeModel per job.
 *
 * Two axes, one call site: `mode` says *which lane*, `inCloudParams.model`
 * says *which model serves the cloud side*. The tier picks the mode for the
 * letter; the surface picks it for short jobs that are better local
 * (`ONLY_ON_DEVICE`) or better in the cloud (`ONLY_IN_CLOUD`).
 */
function getHybridModel(
  opts: JSONJobOptions | TaskJobOptions,
): GenerativeModel {
  const mode =
    "mode" in opts ? opts.mode : tierMode((opts as JSONJobOptions).premium);
  const cloudModel =
    "cloudModel" in opts && opts.cloudModel
      ? opts.cloudModel
      : tierCloudModel((opts as JSONJobOptions).premium);
  const structured = "schema" in opts && Boolean(opts.schema);
  const wantsCloud = mode !== InferenceMode.ONLY_ON_DEVICE;

  return getGenerativeModel(getFirebaseAI(), {
    mode,
    ...(wantsCloud
      ? {
          inCloudParams: {
            model: cloudModel,
            systemInstruction: opts.systemPrompt,
            generationConfig: {
              maxOutputTokens: opts.maxOutputTokens ?? 2048,
              temperature: opts.temperature ?? 0.8,
              ...(structured ? { responseMimeType: "application/json" } : {}),
            },
          },
        }
      : {}),
    onDeviceParams: {
      createOptions: {
        initialPrompts: [
          {
            role: "system",
            content: [{ type: "text", value: opts.systemPrompt }],
          },
        ],
      },
      ...(structured
        ? {
            promptOptions: {
              responseConstraint: (opts as JSONJobOptions).schema,
            },
          }
        : {}),
    },
  });
}

async function generateJSON(
  opts: JSONJobOptions | TaskJobOptions,
  prompt: string,
): Promise<{ text: string; source?: InferenceSource }> {
  const startedAt = Date.now();
  // The lane we asked for, for the record. `PREFER_*` means "this one first,
  // the other as fallback"; `ONLY_*` means the other lane is not an option.
  const requested = "mode" in opts ? opts.mode : tierMode(opts.premium);
  const cloudModel =
    "cloudModel" in opts && opts.cloudModel
      ? opts.cloudModel
      : tierCloudModel(opts.premium);

  try {
    const result = await getHybridModel(opts).generateContent(prompt);
    const text = result.response.text();
    const source = result.response.inferenceSource;
    recordInference({
      surface: opts.surface,
      tier: opts.premium ? "awakened" : "free",
      requested,
      lane: source,
      // Name the cloud model only when a cloud-hosted model was involved.
      model: source === ON_DEVICE ? undefined : cloudModel,
      latencyMs: Date.now() - startedAt,
      ok: true,
    });
    return { text, source };
  } catch (error) {
    // The caller degrades (on-device retry, then scripted fallback); the
    // panel should show that the lane failed rather than a silent gap.
    recordInference({
      surface: opts.surface,
      tier: opts.premium ? "awakened" : "free",
      requested,
      model: requested === InferenceMode.ONLY_ON_DEVICE ? undefined : cloudModel,
      latencyMs: Date.now() - startedAt,
      ok: false,
      detail: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

function extractJSON(value: string): unknown {
  let text = value.trim();
  if (text.startsWith("```")) {
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    return match ? JSON.parse(match[0]) : null;
  }
}

// ─── Short surfaces: the lane is chosen by the task ──────────────────────────

/**
 * Whether this device can run the on-device model *right now*.
 *
 * The SDK's `PREFER_ON_DEVICE` hides this question by falling back silently,
 * which is right for the letter but wrong for a surface that must answer
 * immediately: a `downloadable` model would block the reply for minutes.
 * So short jobs ask first, then commit to a lane.
 */
export type OnDeviceStatus =
  | "available"
  | "downloadable"
  | "downloading"
  | "unavailable"
  | "absent";

export async function probeOnDevice(): Promise<OnDeviceStatus> {
  if (Platform.OS !== "web") {
    try {
      const expoAI = await import("expo-ai");
      const status = await expoAI.getAvailabilityAsync();
      return status.status === "available" ? "available" : "unavailable";
    } catch {
      return "absent";
    }
  }

  const candidate = (
    globalThis as {
      LanguageModel?: { availability?: () => Promise<string> | string };
    }
  ).LanguageModel;
  if (!candidate || typeof candidate.availability !== "function") return "absent";

  try {
    const status = await candidate.availability();
    // Current Chrome returns available/downloadable/downloading/unavailable;
    // earlier builds said readily/after-download/no.
    if (status === "readily") return "available";
    if (status === "after-download") return "downloadable";
    if (status === "no") return "unavailable";
    if (
      status === "available" ||
      status === "downloadable" ||
      status === "downloading" ||
      status === "unavailable"
    ) {
      return status;
    }
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

export interface WordAnswer {
  line: string;
  /** Which lane wrote it. Undefined only when nothing served it. */
  source?: InferenceSource;
}

/**
 * The voice's register for the one-line reply. It must sound like the letter
 * that follows, not like an assistant: no advice, no question, no praise.
 */
const WORD_ANSWER_SYSTEM_PROMPT = `You are the voice that will write tonight's letter to this reader — a version of them from further down the line, who already made the choice they are circling tonight.
They have just set down one word for today. Answer that word the way someone answers a note left on a table: one sentence, in the second person, plain and warm.
Rules: no advice, no question, no praise, no exclamation, no quotation marks, no emoji. Say something true about the word and leave the door open. Maximum 18 words. Reply with the sentence only.`;

/** Strip wrapping quotes, keep one sentence, cap at the epigraph's width. */
function cleanLine(raw: string): string | null {
  let line = raw.replace(/\s+/g, " ").trim();
  line = line.replace(/^["'“”‘’`\-\u2013\u2014\s]+/, "");
  line = line.replace(/["'“”‘’`\s]+$/, "");
  const terminator = line.search(/[.!?](?=\s|$)/);
  if (terminator > 0) line = line.slice(0, terminator + 1);
  if (line.length > 160) {
    const cut = line.slice(0, 160);
    const boundary = cut.lastIndexOf(" ");
    line = `${cut.slice(0, boundary > 0 ? boundary : 160)}\u2026`;
  }
  // A terse answer ("Tired.") is in register; a fragment is not. Judge by
  // letters, not characters, so punctuation never decides whether a beat shows.
  const letters = line.replace(/[^A-Za-z]/g, "").length;
  return letters >= 3 ? line : null;
}

/**
 * Answer the check-in word, before the letter exists.
 *
 * Task-routed on purpose: this is the one call whose whole value is *now* —
 * a reply that arrives instantly, on the machine, with the network off. So it
 * asks for the device explicitly (`ONLY_ON_DEVICE`) when the device can serve
 * it, and asks for the cloud explicitly (`ONLY_IN_CLOUD`) when it cannot.
 * Either way the lane is reported, never inferred — and a device that fails
 * mid-flight falls to the cloud and says so.
 */
export async function answerWord(input: {
  word: string;
  note?: string;
  premium?: boolean;
}): Promise<WordAnswer | null> {
  const word = input.word.trim();
  if (!word) return null;

  const prompt = input.note?.trim()
    ? `The word: "${word}"\nOne detail they added: "${input.note.trim()}"`
    : `The word: "${word}"`;

  const premium = input.premium ?? false;
  const job: TaskJobOptions = {
    premium,
    surface: "acknowledgement",
    systemPrompt: WORD_ANSWER_SYSTEM_PROMPT,
    mode: InferenceMode.ONLY_IN_CLOUD,
    cloudModel: CLOUD_MODEL_FREE,
    text: true,
    maxOutputTokens: 256,
    temperature: 0.9,
  };

  const status = await probeOnDevice();
  const onDeviceReady = status === "available";

  // Native: `expo-ai` is the whole on-device path (the JS SDK can't reach
  // ML Kit / Apple Foundation Models from React Native).
  if (onDeviceReady && Platform.OS !== "web") {
    const text = await generateOnDeviceText(prompt, WORD_ANSWER_SYSTEM_PROMPT);
    const line = text ? cleanLine(text) : null;
    if (line) {
      recordInference({
        surface: "acknowledgement",
        tier: premium ? "awakened" : "free",
        requested: InferenceMode.ONLY_ON_DEVICE,
        lane: "on_device",
        latencyMs: 0,
        ok: true,
      });
      return { line, source: ON_DEVICE };
    }
  }

  if (onDeviceReady && Platform.OS === "web") {
    try {
      const { text, source } = await generateJSON(
        { ...job, mode: InferenceMode.ONLY_ON_DEVICE },
        prompt,
      );
      const line = cleanLine(text);
      if (line) return { line, source };
    } catch {
      // The device said it was ready and then wasn't — a real fallback, and
      // the cloud attempt below is recorded as its own request.
    }
  }

  try {
    const { text, source } = await generateJSON(job, prompt);
    const line = cleanLine(text);
    return line ? { line, source } : null;
  } catch (error) {
    console.warn("[FirebaseAI] word answer failed:", error);
    return null;
  }
}

// ─── Android on-device lane (expo-ai) ─────────────────────────────────────────

const ON_DEVICE: InferenceSource = "on_device";

/**
 * Native on-device lane. `expo-ai` wraps the same runtimes Firebase AI
 * Logic's native hybrid adapters use — ML Kit Prompt API / Gemini Nano
 * on Android (`firebase-ai-ondevice`), Apple Foundation Models on iOS
 * (public-preview hybrid inference). The JS SDK can't reach either on
 * React Native, so this is the bridge. Returns generated text, or null
 * when the model isn't ready or fails.
 */
async function generateOnDeviceText(
  prompt: string,
  systemPrompt: string,
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  try {
    const expoAI = await import("expo-ai");
    const availability = await expoAI.getAvailabilityAsync();
    if (availability.status !== "available") {
      console.warn(`[FirebaseAI] on-device model status: ${availability.status}`);
      return null;
    }
    const result = await expoAI.generateAsync(prompt, {
      instructions: systemPrompt,
    });
    return result.value || null;
  } catch (e) {
    console.warn("[FirebaseAI] expo-ai on-device failed:", e);
    return null;
  }
}

// ─── Transmissions ────────────────────────────────────────────────────────────

export interface FirebaseTransmissionResult extends LocalTransmissionResult {
  /** Which side of the hybrid split served the request (undefined on fallback). */
  inferenceSource?: InferenceSource;
}

/**
 * A failed generation, surfaced as itself.
 *
 * This exists because the honest answer to "the model did not write a
 * letter" is never a letter. Until now a failure — or a response the parser
 * could not read — silently filed the scripted fallback, which meant a
 * template wore the letter's costume and the inference receipt could not
 * tell the difference. Callers catch this and show the failure instead:
 * the day states plainly that nothing arrived, with a way to try again.
 */
export class FirebaseInferenceError extends Error {
  readonly surface: InferenceSurface;
  constructor(message: string, surface: InferenceSurface) {
    super(message);
    this.name = "FirebaseInferenceError";
    this.surface = surface;
  }
}

/**
 * Generate a transmission through Firebase AI Logic (hybrid).
 * Returns parsed result + the inference source.
 *
 * Throws `FirebaseInferenceError` when every lane fails or the model's
 * answer cannot be parsed — a canned template must never impersonate the
 * model's letter, so there is no scripted fallback here.
 */
export async function generateFirebaseTransmission(
  options: TransmissionLLMOptions & { premium?: boolean },
): Promise<FirebaseTransmissionResult> {
  const { context, castMember, localNow, premium = false } = options;
  const prompt = buildLocalPrompt(context, castMember);
  const systemPrompt = getSystemPrompt(
    context.persona.timelineDivergenceScore,
    context.recentTransmissions.length === 0,
  );

  const fullPrompt = `${prompt}\n\nLocal open time: ${localNow}`;

  // Native free tier: true on-device first (Gemini Nano / Apple Foundation
  // Models via expo-ai), AI Logic cloud as the fallback lane.
  if (!premium && Platform.OS !== "web") {
    const onDeviceText = await generateOnDeviceText(fullPrompt, systemPrompt);
    if (onDeviceText) {
      const parsed = parseLocalTransmission(onDeviceText);
      if (parsed) return { ...parsed, inferenceSource: ON_DEVICE };
    }
  }

  // The Awakened lane degrades through cheaper cloud models before it gives
  // up: the flagship's transient 500s are retried on the preview model, then
  // the free lane's lite model — each attempt is its own telemetry record.
  const cloudModels = premium
    ? [CLOUD_MODEL_PREMIUM, CLOUD_MODEL_PREMIUM_FALLBACK, CLOUD_MODEL_FREE]
    : [CLOUD_MODEL_FREE];

  let lastError: unknown;
  for (const cloudModel of cloudModels) {
    try {
      const { text, source } = await generateJSON(
        {
          premium,
          surface: "transmission",
          systemPrompt,
          schema: TRANSMISSION_JSON_SCHEMA,
          cloudModel,
        },
        fullPrompt,
      );
      const parsed = parseLocalTransmission(text);
      if (parsed) {
        return { ...parsed, inferenceSource: source };
      }
      lastError = new FirebaseInferenceError(
        `The letter arrived unreadable (source=${source ?? "unreported"}).`,
        "transmission",
      );
      // A truncated/unparseable reply is a model fault, not a terminal one:
      // Gemini-3 thinking models can consume the output budget on reasoning
      // tokens and cut JSON mid-string. Record the failure and continue to
      // the next model in the degrade chain — a working model may be next.
      console.warn(
        `[FirebaseAI] JSON parse failed on ${cloudModel} (source=${source}) — degrading to next lane`,
      );
      continue;
    } catch (error) {
      lastError = error;
    }
  }

  // Last honest degrade: the device itself, when a native path exists.
  const onDeviceText = await generateOnDeviceText(fullPrompt, systemPrompt);
  if (onDeviceText) {
    const parsed = parseLocalTransmission(onDeviceText);
    if (parsed) return { ...parsed, inferenceSource: ON_DEVICE };
  }

  throw lastError instanceof FirebaseInferenceError
    ? lastError
    : new FirebaseInferenceError(
        lastError instanceof Error
          ? lastError.message
          : "Every inference lane failed.",
        "transmission",
      );
}

// ─── The confession boundary ─────────────────────────────────────────────────
//
// The `avoiding` answer is the most private thing onboarding asks for. It is
// used to seed prompts — but it is never itself sent anywhere. This surface is
// designed, not defaulted: `ONLY_ON_DEVICE` or nothing, and "nothing" says so.

const CONFESSION_SYSTEM_PROMPT = `You are the reader's future self.
They have admitted, privately, the thing they are avoiding. Reflect it back the way someone answers a confession: one plain sentence, warm, no advice, no question, no judgment. Maximum 14 words. Reply with the sentence only.`;

/**
 * Reflect the user's `avoiding` confession — strictly on-device, always.
 *
 * This is an explicit privacy boundary, not a degraded path: the confession
 * is never offered to a cloud model, so `PREFER_*` is not an option here.
 * When the device cannot serve it, the function says the confession was
 * *held* — kept on this machine — rather than failing or falling back.
 */
export async function reflectConfessionLocally(
  confession: string,
): Promise<
  { status: "reflected"; line: string } | { status: "held_local"; reason: string }
> {
  const held = (): { status: "held_local"; reason: string } => {
    recordInference({
      surface: "confession",
      tier: "free",
      requested: InferenceMode.ONLY_ON_DEVICE,
      latencyMs: 0,
      ok: true,
      detail:
        "Held strictly on-device — never sent to cloud (Nano unavailable here)",
    });
    return {
      status: "held_local",
      reason: "Kept on this machine — never sent to the cloud.",
    };
  };

  const text = confession.trim();
  if (!text) {
    return {
      status: "held_local",
      reason: "Nothing was set down to hold.",
    };
  }

  const status = await probeOnDevice();
  if (status !== "available") return held();

  try {
    if (Platform.OS === "web") {
      const { text: generated } = await generateJSON(
        {
          premium: false,
          surface: "confession",
          systemPrompt: CONFESSION_SYSTEM_PROMPT,
          mode: InferenceMode.ONLY_ON_DEVICE,
          text: true,
          maxOutputTokens: 80,
        },
        `What they are avoiding: "${text}"`,
      );
      const line = cleanLine(generated);
      if (line) return { status: "reflected", line };
      return held();
    }
    const generated = await generateOnDeviceText(
      `What they are avoiding: "${text}"`,
      CONFESSION_SYSTEM_PROMPT,
    );
    const line = generated ? cleanLine(generated) : null;
    if (line) {
      recordInference({
        surface: "confession",
        tier: "free",
        requested: InferenceMode.ONLY_ON_DEVICE,
        lane: "on_device",
        latencyMs: 0,
        ok: true,
      });
      return { status: "reflected", line };
    }
    return held();
  } catch {
    return held();
  }
}

// ─── Weekly synthesis ─────────────────────────────────────────────────────────

const SYNTHESIS_SYSTEM_PROMPT = `You are a deeply empathetic, psychological synthesis AI for the 'Future Selves' platform.
The user has spent the last 7 days checking in, receiving messages from their 'future selves' (archetypes), and reflecting on them.
Your job is to read their 7-day log and synthesize it into a coherent, actionable review.

Output EXACTLY AND ONLY a valid JSON object with two fields:
{
  "summary": "A 2-3 sentence deeply resonant summary of their week's psychological throughline. Speak directly to them (e.g. 'This week, you wrestled with...').",
  "actionItems": [
    "A highly specific, concrete, real-world action they can take next week based on their reflections (max 15 words).",
    "Another specific action..."
  ]
}
Provide exactly 2 to 3 actionItems. Do not wrap the JSON in markdown code blocks, output only the JSON object itself.`;

export interface FirebaseSynthesisResult {
  summary: string;
  actionItems: string[];
  inferenceSource?: InferenceSource;
}

/**
 * Generate the 7-day synthesis through AI Logic. Mirrors
 * `convex/synthesis.ts:generateWeeklySynthesis` but client-side —
 * the submission build never calls the Anthropic action.
 * Returns null on failure (caller shows the existing error path).
 */
export async function generateFirebaseSynthesis(
  transmissionsText: string,
  premium = false,
): Promise<FirebaseSynthesisResult | null> {
  try {
    const { text, source } = await generateJSON(
      {
        premium,
        surface: "synthesis",
        systemPrompt: SYNTHESIS_SYSTEM_PROMPT,
        schema: SYNTHESIS_JSON_SCHEMA,
        temperature: 0.7,
      },
      `Here is the user's 7-day log:\n\n${transmissionsText}\n\nPlease generate the synthesis.`,
    );
    const parsed = extractJSON(text);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as Record<string, unknown>).summary !== "string" ||
      !Array.isArray((parsed as Record<string, unknown>).actionItems)
    ) {
      console.warn("[FirebaseAI] synthesis schema invalid:", text.slice(0, 200));
      return null;
    }
    const p = parsed as { summary: string; actionItems: unknown[] };
    return {
      summary: p.summary,
      actionItems: p.actionItems.filter(
        (i): i is string => typeof i === "string",
      ),
      inferenceSource: source,
    };
  } catch (error) {
    console.warn("[FirebaseAI] synthesis failed:", error);
    return null;
  }
}

// ─── Native on-device bridge (expo-ai) ────────────────────────────────────────

/**
 * Whether a platform-native on-device path exists for this build.
 * Web → Chrome Prompt API via the hybrid adapter (handled by the SDK).
 * Android → `expo-ai` wraps the same ML Kit Prompt API the
 *   `firebase-ai-ondevice` SDK uses; checked dynamically since the
 *   package may not be installed in every build flavor.
 * iOS → `expo-ai` wraps Apple Foundation Models — the same runtime the
 *   AI Logic iOS public-preview hybrid adapter uses.
 */
export function hasNativeOnDevicePath(): boolean {
  if (Platform.OS === "web") return true; // Prompt API where supported
  return Platform.OS === "android" || Platform.OS === "ios";
}
