import { readFileSync } from "fs"
import { join, dirname } from "path"
import { fileURLToPath } from "url"

const __dirname = dirname(fileURLToPath(import.meta.url))

export interface ModelEntry {
  id: string
  name: string
  tier: "premium" | "open-source"
  reasoning: boolean
  tool_call: boolean
  cost: {
    input: number
    output: number
    cache_read?: number
    cache_write?: number
  }
  limit: { context: number; output: number }
}

export function loadModels(): ModelEntry[] {
  const modelsPath = join(__dirname, "..", "models.json")
  return JSON.parse(readFileSync(modelsPath, "utf-8"))
}

/**
 * The config key used for a model is the part of its id after the first `/`
 * (if any), lowercased. Command Code routes the full `id` upstream, so the
 * full `modelID` is preserved separately.
 */
export function toConfigKey(id: string): string {
  const slashIdx = id.indexOf("/")
  const short = slashIdx >= 0 ? id.slice(slashIdx + 1) : id
  return short.toLowerCase()
}

export interface V1ModelConfig {
  id: string
  name: string
  reasoning: boolean
  tool_call: boolean
  cost: Record<string, number>
  limit: { context: number; output: number }
}

/** Model shape consumed by the legacy (V1) `config` hook. */
export function toV1ModelConfig(entry: ModelEntry): V1ModelConfig {
  const cost: Record<string, number> = { input: entry.cost.input, output: entry.cost.output }
  if (entry.cost.cache_read !== undefined) cost.cache_read = entry.cost.cache_read
  if (entry.cost.cache_write !== undefined) cost.cache_write = entry.cost.cache_write
  return {
    id: entry.id,
    name: entry.name,
    reasoning: entry.reasoning,
    tool_call: entry.tool_call,
    cost,
    limit: entry.limit,
  }
}

export interface V2ModelDraft {
  modelID: string
  name: string
  capabilities: { tools: boolean; input: string[]; output: string[] }
  limit: { context: number; output: number }
  cost: {
    input: number
    output: number
    cache?: { read: number; write: number }
  }
}

/** Model draft consumed by the OpenCode V2 `ctx.catalog` API. */
export function toV2ModelDraft(entry: ModelEntry): V2ModelDraft {
  const draft: V2ModelDraft = {
    modelID: entry.id,
    name: entry.name,
    capabilities: {
      tools: entry.tool_call,
      input: ["text"],
      output: ["text"],
    },
    limit: entry.limit,
    cost: { input: entry.cost.input, output: entry.cost.output },
  }
  if (entry.cost.cache_read !== undefined) {
    draft.cost.cache = {
      read: entry.cost.cache_read,
      write: entry.cost.cache_write ?? 0,
    }
  }
  return draft
}

export function toV2ModelMap(entries: ModelEntry[]): Record<string, V2ModelDraft> {
  const map: Record<string, V2ModelDraft> = {}
  for (const entry of entries) {
    map[toConfigKey(entry.id)] = toV2ModelDraft(entry)
  }
  return map
}
