/**
 * Curated catalog of the AI models Notora can talk to.
 *
 * This module is imported on the client (the model picker lives in the header),
 * so it must contain NO secrets — only ids, labels, and public pricing.
 *
 * WHICH PROVIDERS APPEAR: the picker shows a provider's models when that
 * provider is listed in `NEXT_PUBLIC_AI_PROVIDERS`. That follows the pattern
 * already used here for `NEXT_PUBLIC_AZURE_OPENAI_DEPLOYMENT_NAME` — the
 * client needs to know what to offer, and real API keys must stay server-side.
 *
 *   NEXT_PUBLIC_AI_PROVIDERS=google,anthropic,openai,azure,nvidia
 *
 * The matching server-side key must also be set, or calls fail with a clear
 * error naming the missing variable.
 */

export type AIProvider = 'google' | 'openai' | 'anthropic' | 'azure' | 'nvidia';

/** Shown as a pill in the picker so the tradeoff is visible at a glance. */
export type ModelTag = 'flagship' | 'balanced' | 'cheap' | 'fast' | 'reasoning' | 'legacy';

export interface CatalogModel {
  /** Provider-qualified unique id — the value the picker stores. */
  key: string;
  /** The id sent to the provider's API. Not unique across providers. */
  id: string;
  provider: AIProvider;
  label: string;
  tags: ModelTag[];
  /** USD per million input / output tokens, where published. */
  inputPerMTok?: number;
  /** USD per million cached input tokens; usage tracking assumes 10% of input if unset. */
  cachedInputPerMTok?: number;
  outputPerMTok?: number;
  contextWindow?: number;
  notes?: string;
}

const AZURE_DEPLOYMENT = process.env.NEXT_PUBLIC_AZURE_OPENAI_DEPLOYMENT_NAME ?? 'gpt-5.4';

/** Anthropic — ids, pricing and context per the Claude platform docs. */
export const ANTHROPIC_MODELS: CatalogModel[] = [
  { key: 'anthropic::claude-opus-5', id: 'claude-opus-5', provider: 'anthropic',
    label: 'Claude Opus 5', tags: ['flagship', 'reasoning'],
    inputPerMTok: 5, outputPerMTok: 25, contextWindow: 1_000_000,
    notes: 'Best for long-form reflection and deep summaries.' },
  { key: 'anthropic::claude-sonnet-5', id: 'claude-sonnet-5', provider: 'anthropic',
    label: 'Claude Sonnet 5', tags: ['balanced'],
    inputPerMTok: 3, outputPerMTok: 15, contextWindow: 1_000_000,
    notes: 'Near-Opus quality at lower cost. Good default.' },
  { key: 'anthropic::claude-haiku-4-5', id: 'claude-haiku-4-5', provider: 'anthropic',
    label: 'Claude Haiku 4.5', tags: ['cheap', 'fast'],
    inputPerMTok: 1, outputPerMTok: 5, contextWindow: 200_000,
    notes: 'Cheapest and fastest — ideal for note titles and quick transforms.' },
  { key: 'anthropic::claude-opus-4-8', id: 'claude-opus-4-8', provider: 'anthropic',
    label: 'Claude Opus 4.8', tags: ['reasoning'],
    inputPerMTok: 5, outputPerMTok: 25, contextWindow: 1_000_000,
    notes: 'Previous-generation Opus.' },
  { key: 'anthropic::claude-fable-5', id: 'claude-fable-5', provider: 'anthropic',
    label: 'Claude Fable 5', tags: ['flagship', 'reasoning'],
    inputPerMTok: 10, outputPerMTok: 50, contextWindow: 1_000_000,
    notes: 'Most capable, highest cost. Requires 30-day data retention.' },
];

/** OpenAI — first-party API (not Azure). */
export const OPENAI_MODELS: CatalogModel[] = [
  // GPT-6.x — ids and prices copied from ai-expense-tracker's catalog
  // (confirmed against GET /v1/models 2026-11-20, pricing page 2026-11-24).
  { key: 'openai::gpt-6.2-astra', id: 'gpt-6.2-astra', provider: 'openai',
    label: 'GPT-6.2 Astra', tags: ['flagship', 'reasoning'],
    inputPerMTok: 8, cachedInputPerMTok: 0.4, outputPerMTok: 40,
    notes: 'Newest flagship (Nov 2026).' },
  { key: 'openai::gpt-6.2-sol', id: 'gpt-6.2-sol', provider: 'openai',
    label: 'GPT-6.2 Sol', tags: ['balanced'],
    inputPerMTok: 2, cachedInputPerMTok: 0.1, outputPerMTok: 10,
    notes: 'Newest general-purpose tier. Good default.' },
  { key: 'openai::gpt-6.1-sol', id: 'gpt-6.1-sol', provider: 'openai',
    label: 'GPT-6.1 Sol', tags: ['balanced'],
    inputPerMTok: 2, cachedInputPerMTok: 0.1, outputPerMTok: 10 },
  { key: 'openai::gpt-6.1-terra', id: 'gpt-6.1-terra', provider: 'openai',
    label: 'GPT-6.1 Terra', tags: ['fast'],
    inputPerMTok: 1, cachedInputPerMTok: 0.05, outputPerMTok: 5, notes: 'Fast mid tier.' },
  { key: 'openai::gpt-6-astra', id: 'gpt-6-astra', provider: 'openai',
    label: 'GPT-6 Astra', tags: ['reasoning'],
    inputPerMTok: 10, cachedInputPerMTok: 1, outputPerMTok: 50 },
  { key: 'openai::gpt-6-sol', id: 'gpt-6-sol', provider: 'openai',
    label: 'GPT-6 Sol', tags: ['balanced'],
    inputPerMTok: 2, cachedInputPerMTok: 0.2, outputPerMTok: 10 },
  { key: 'openai::gpt-6-luna', id: 'gpt-6-luna', provider: 'openai',
    label: 'GPT-6 Luna', tags: ['cheap', 'fast'],
    inputPerMTok: 0.1, cachedInputPerMTok: 0.01, outputPerMTok: 0.5,
    notes: 'Cheapest GPT-6 tier — ideal for note titles and quick transforms.' },
  { key: 'openai::gpt-5.6-sol', id: 'gpt-5.6-sol', provider: 'openai',
    label: 'GPT-5.6 Sol', tags: ['reasoning'],
    inputPerMTok: 5, outputPerMTok: 30, contextWindow: 1_050_000,
    notes: 'Previous flagship.' },
  { key: 'openai::gpt-5.6-terra', id: 'gpt-5.6-terra', provider: 'openai',
    label: 'GPT-5.6 Terra', tags: ['balanced'],
    inputPerMTok: 2, outputPerMTok: 12, contextWindow: 1_050_000 },
  { key: 'openai::gpt-5.6-luna', id: 'gpt-5.6-luna', provider: 'openai',
    label: 'GPT-5.6 Luna', tags: ['cheap', 'fast'],
    inputPerMTok: 0.2, outputPerMTok: 1.2, contextWindow: 1_050_000,
    notes: 'Cheapest and fastest.' },
  { key: 'openai::gpt-5.5-pro', id: 'gpt-5.5-pro', provider: 'openai',
    label: 'GPT-5.5 Pro', tags: ['reasoning'],
    inputPerMTok: 30, outputPerMTok: 180, contextWindow: 272_000,
    notes: 'Very high cost. Hardest one-off analysis only.' },
  { key: 'openai::gpt-5.5', id: 'gpt-5.5', provider: 'openai',
    label: 'GPT-5.5', tags: ['legacy'],
    inputPerMTok: 5, outputPerMTok: 30, contextWindow: 272_000 },
  { key: 'openai::gpt-5.4-pro', id: 'gpt-5.4-pro', provider: 'openai',
    label: 'GPT-5.4 Pro', tags: ['reasoning'],
    inputPerMTok: 30, outputPerMTok: 180 },
  { key: 'openai::gpt-5.4', id: 'gpt-5.4', provider: 'openai',
    label: 'GPT-5.4', tags: ['legacy'],
    inputPerMTok: 2.5, outputPerMTok: 15 },
  { key: 'openai::gpt-5.4-mini', id: 'gpt-5.4-mini', provider: 'openai',
    label: 'GPT-5.4 mini', tags: ['fast'],
    inputPerMTok: 0.75, outputPerMTok: 4.5 },
  { key: 'openai::gpt-5.4-nano', id: 'gpt-5.4-nano', provider: 'openai',
    label: 'GPT-5.4 nano', tags: ['cheap', 'fast'],
    inputPerMTok: 0.2, outputPerMTok: 1.25 },
  { key: 'openai::o4-mini', id: 'o4-mini', provider: 'openai',
    label: 'o4-mini', tags: ['reasoning', 'cheap'],
    inputPerMTok: 1.1, outputPerMTok: 4.4 },
];

/** Google Gemini — served through Genkit. */
export const GOOGLE_MODELS: CatalogModel[] = [
  { key: 'google::gemini-3-flash-preview', id: 'gemini-3-flash-preview', provider: 'google',
    label: 'Gemini 3 Flash (preview)', tags: ['fast'] },
  { key: 'google::gemini-2.5-flash', id: 'gemini-2.5-flash', provider: 'google',
    label: 'Gemini 2.5 Flash', tags: ['balanced', 'fast'] },
  { key: 'google::gemini-2.5-flash-lite', id: 'gemini-2.5-flash-lite', provider: 'google',
    label: 'Gemini 2.5 Flash Lite', tags: ['cheap', 'fast'] },
];

/**
 * Azure AI Foundry — the deployment already configured for this app. Kept as a
 * separate provider from first-party OpenAI on purpose: an Azure deployment
 * named `gpt-5.4` and OpenAI's `gpt-5.4` are different endpoints with separate
 * billing, so both can be offered at once without one shadowing the other.
 */
// Deployments on the Azure OpenAI resource (AZURE_OPENAI_ENDPOINT), checked live 2026-12-01.
// Context 1.05M (published), output capped at 128K by the deployment; the deployments'
// per-minute token limits (Luna 100K, Terra 150K) cap a single request lower in practice.
const AZURE_DEPLOYMENTS: CatalogModel[] = [
  { key: 'azure::gpt-6-luna', id: 'gpt-6-luna', provider: 'azure',
    label: 'GPT-6 Luna (Azure)', tags: ['cheap', 'fast'],
    inputPerMTok: 0.1, cachedInputPerMTok: 0.01, outputPerMTok: 0.5, contextWindow: 1_050_000,
    notes: 'The app default — billed to Azure credits.' },
  { key: 'azure::gpt-6.1-terra', id: 'gpt-6.1-terra', provider: 'azure',
    label: 'GPT-6.1 Terra (Azure)', tags: ['balanced'],
    inputPerMTok: 1, cachedInputPerMTok: 0.05, outputPerMTok: 5, contextWindow: 1_050_000,
    notes: 'Stronger mid tier — billed to Azure credits.' },
];
export const AZURE_MODELS: CatalogModel[] = AZURE_DEPLOYMENTS.some(m => m.id === AZURE_DEPLOYMENT)
  ? AZURE_DEPLOYMENTS
  : [...AZURE_DEPLOYMENTS, { key: `azure::${AZURE_DEPLOYMENT}`, id: AZURE_DEPLOYMENT, provider: 'azure',
      label: `${AZURE_DEPLOYMENT} (Azure)`, tags: [], notes: 'Your Azure deployment — billed to Azure credits.' }];

/**
 * NVIDIA build.nvidia.com — free OpenAI-compatible endpoint (NVIDIA_API_KEY).
 * Free tier: roughly 40 requests/min per account, evaluation use only, no SLA.
 * Ids from GET /v1/models on 2026-12-01; context set to 1M for every model
 * (some actually serve less by default, e.g. Nemotron 3 Ultra defaults to 256K).
 */
const nvidia = (id: string, label: string, tags: ModelTag[], notes: string): CatalogModel => ({
  key: `nvidia::${id}`, id, provider: 'nvidia', label, tags,
  inputPerMTok: 0, outputPerMTok: 0, contextWindow: 1_000_000, notes,
});
export const NVIDIA_MODELS: CatalogModel[] = [
  nvidia('moonshotai/kimi-k3.1-pro', 'Kimi K3.1 Pro', ['flagship', 'reasoning'], 'Strongest model here, but was timing out on NVIDIA as of 1 Dec 2026.'),
  nvidia('mistralai/mistral-large-4-1t-a52b', 'Mistral Large 4', ['flagship'], 'Best model that works; speed varies (3s to over a minute).'),
  nvidia('nvidia/nemotron-3-ultra-550b-a55b', 'Nemotron 3 Ultra', ['reasoning'], 'NVIDIA’s largest model; good with long inputs.'),
  nvidia('stepfun-ai/step-5-preview', 'Step 5 (preview)', ['balanced'], 'Solid all-rounder.'),
  nvidia('minimaxai/minimax-m3.1-flash', 'MiniMax M3.1 Flash', ['fast'], 'Quick replies.'),
  nvidia('z-ai/glm-5.3-flash', 'GLM 5.3 Flash', ['fast'], 'Was not responding on NVIDIA as of 1 Dec 2026.'),
  nvidia('nvidia/nemotron-3.5-super-vl-120b-a12b', 'Nemotron 3.5 Super VL', ['balanced'], 'Fast, and can read images.'),
  nvidia('nvidia/nemotron-3.5-lightning-30b-a3b', 'Nemotron 3.5 Lightning', ['reasoning', 'fast'], 'Thinks before answering.'),
  nvidia('nvidia/nemotron-3-nano-omni-30b-a3b-reasoning', 'Nemotron 3 Nano Omni', ['reasoning', 'cheap'], 'Small reasoning model.'),
  nvidia('poolside/laguna-xs-2.1', 'Laguna XS 2.1', ['fast', 'cheap'], 'Fastest of these; light tasks.'),
];

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  anthropic: 'Anthropic (Claude)',
  openai: 'OpenAI',
  google: 'Google Gemini',
  azure: 'Azure AI Foundry',
  nvidia: 'NVIDIA (free)',
};

export const TAG_LABELS: Record<ModelTag, string> = {
  flagship: 'top', balanced: 'balanced', cheap: 'cheap',
  fast: 'fast', reasoning: 'reasoning', legacy: 'older',
};

const ALL_MODELS: Record<AIProvider, CatalogModel[]> = {
  anthropic: ANTHROPIC_MODELS,
  openai: OPENAI_MODELS,
  google: GOOGLE_MODELS,
  azure: AZURE_MODELS,
  nvidia: NVIDIA_MODELS,
};

/** Direct providers first — they're the ones you pick deliberately. */
export const PROVIDER_ORDER: AIProvider[] = ['anthropic', 'openai', 'google', 'azure', 'nvidia'];

/**
 * Providers enabled for this deployment. Defaults to Google + Azure, which is
 * what Notora shipped with before OpenAI and Anthropic were added, so an
 * existing install keeps working with no env changes.
 */
export function enabledProviders(): AIProvider[] {
  const raw = process.env.NEXT_PUBLIC_AI_PROVIDERS;
  if (!raw || !raw.trim()) return ['google', 'azure'];
  const wanted = raw.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return PROVIDER_ORDER.filter(p => wanted.includes(p));
}

/**
 * Every model on offer, in picker order.
 *
 * `providers` should be supplied by the server (see
 * `resolveEnabledProviders()` in ai-providers-server.ts). Without it we fall
 * back to the client-visible env var, which only works if it was present at
 * build time — that fallback is why newly-added API keys used to have no
 * effect on the picker.
 */
export function availableModels(providers?: AIProvider[]): CatalogModel[] {
  return (providers?.length ? providers : enabledProviders()).flatMap(p => ALL_MODELS[p]);
}

/**
 * Resolve a stored selection to a catalog entry.
 *
 * Accepts a provider-qualified key (`"openai::gpt-5.6-sol"`) or a bare id
 * (`"gemini-2.5-flash"`). The bare-id path keeps selections that were
 * persisted before keys existed working. On an ambiguous bare id we prefer
 * Azure, since that deployment is explicitly configured for this app while the
 * direct catalogs are defaults.
 */
export function resolveModel(idOrKey: string | undefined | null, providers?: AIProvider[]): CatalogModel | undefined {
  if (!idOrKey) return undefined;
  const models = availableModels(providers);
  const exact = models.find(m => m.key === idOrKey);
  if (exact) return exact;
  const matches = models.filter(m => m.id === idOrKey);
  if (matches.length <= 1) return matches[0];
  return matches.find(m => m.provider === 'azure') ?? matches[0];
}

/** The app's default model: GPT-6 Luna on the Azure deployment (billed to Azure credits). */
export const DEFAULT_MODEL = 'azure::gpt-6-luna';
/** Used when Azure isn't enabled: free on NVIDIA, fast, tool-capable and reads images. */
export const FALLBACK_DEFAULT_MODEL = 'nvidia::nvidia/nemotron-3.5-super-vl-120b-a12b';

/** The key the app starts on at every launch. */
export function defaultModelKey(providers?: AIProvider[]): string {
  const models = availableModels(providers);
  // Azure GPT-6 Luna, else the NVIDIA fallback, else a balanced-tagged model, else the first on offer.
  return (models.find(m => m.key === DEFAULT_MODEL) ?? models.find(m => m.key === FALLBACK_DEFAULT_MODEL)
    ?? models.find(m => m.tags.includes('balanced')) ?? models[0])?.key ?? 'google::gemini-2.5-flash';
}

/**
 * The model to use once the server's provider list is known: the user's own
 * pick while it is still on offer, else the default for that list. The model
 * the browser guessed before the list arrived is never kept: without the
 * server list it only sees Google + Azure, so its guess was Gemini 2.5 Flash.
 */
export function startModelKey(providers: AIProvider[] | undefined, picked?: string | null): string {
  return picked && availableModels(providers).some(m => m.key === picked) ? picked : defaultModelKey(providers);
}

/** Parts of the app that can each use their own model (AI models, in the avatar menu). */
export type ModelArea = 'food' | 'chat' | 'notes' | 'journal' | 'tasks' | 'summaries';
export const MODEL_AREAS: { id: ModelArea; label: string; hint: string }[] = [
  { id: 'food', label: 'Food & workout log', hint: 'Log it, meal edits, new foods' },
  { id: 'chat', label: 'Chat assistant', hint: 'The chat bubble on every page' },
  { id: 'notes', label: 'Notes', hint: 'Titles, polish, summaries, custom prompts' },
  { id: 'journal', label: 'Journal', hint: 'Reflect, format, summarise' },
  { id: 'tasks', label: 'Tasks & links', hint: 'Task ordering, next actions, link search' },
  { id: 'summaries', label: 'Summaries & insights', hint: 'Day end, weekly review, fitness insights' },
];

/** The model for one area: its own choice while that model is still on offer, else the default pick. */
export function modelForArea(models: CatalogModel[], fallback: string, override?: string | null): string {
  return override && models.some(m => m.key === override) ? override : fallback;
}
