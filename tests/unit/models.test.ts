import { expect, test } from "bun:test"
import { loadModels, toConfigKey, toV1ModelConfig, toV2ModelDraft, toV2ModelMap } from "../../src/models.js"

test("loadModels reads all entries from models.json", () => {
  const models = loadModels()
  expect(models.length).toBeGreaterThan(0)
  for (const m of models) {
    expect(m.id).toBeTruthy()
    expect(m.name).toBeTruthy()
    expect(m.limit.context).toBeGreaterThan(0)
    expect(m.limit.output).toBeGreaterThan(0)
  }
})

test("toConfigKey strips a provider prefix", () => {
  expect(toConfigKey("deepseek/deepseek-v4-flash")).toBe("deepseek-v4-flash")
})

test("toConfigKey lowercases", () => {
  expect(toConfigKey("zai-org/GLM-5")).toBe("glm-5")
})

test("toConfigKey keeps unprefixed ids unchanged (lowercased)", () => {
  expect(toConfigKey("gpt-5.5")).toBe("gpt-5.5")
})

test("toV1ModelConfig maps a model entry to the V1 shape", () => {
  const entry = {
    id: "claude-haiku-4-5-20251001",
    name: "Claude Haiku 4.5",
    tier: "premium" as const,
    reasoning: false,
    tool_call: true,
    cost: { input: 1, output: 5, cache_read: 0.1, cache_write: 1.25 },
    limit: { context: 200000, output: 8192 },
  }
  expect(toV1ModelConfig(entry)).toEqual({
    id: entry.id,
    name: entry.name,
    reasoning: false,
    tool_call: true,
    cost: { input: 1, output: 5, cache_read: 0.1, cache_write: 1.25 },
    limit: entry.limit,
  })
})

test("toV1ModelConfig omits cache fields when absent", () => {
  const entry = {
    id: "glm-5",
    name: "GLM-5",
    tier: "open-source" as const,
    reasoning: false,
    tool_call: true,
    cost: { input: 0.95, output: 3.15 },
    limit: { context: 200000, output: 131072 },
  }
  expect(toV1ModelConfig(entry).cost).toEqual({ input: 0.95, output: 3.15 })
})

test("toV2ModelDraft maps a model entry to the V2 catalog shape", () => {
  const entry = {
    id: "claude-haiku-4-5-20251001",
    name: "Claude Haiku 4.5",
    tier: "premium" as const,
    reasoning: false,
    tool_call: true,
    cost: { input: 1, output: 5, cache_read: 0.1, cache_write: 1.25 },
    limit: { context: 200000, output: 8192 },
  }
  expect(toV2ModelDraft(entry)).toEqual({
    modelID: entry.id,
    name: entry.name,
    capabilities: { tools: true, input: ["text"], output: ["text"] },
    limit: entry.limit,
    cost: { input: 1, output: 5, cache: { read: 0.1, write: 1.25 } },
  })
})

test("toV2ModelDraft omits cache when not declared", () => {
  const entry = {
    id: "glm-5",
    name: "GLM-5",
    tier: "open-source" as const,
    reasoning: false,
    tool_call: true,
    cost: { input: 0.95, output: 3.15 },
    limit: { context: 200000, output: 131072 },
  }
  expect(toV2ModelDraft(entry).cost).toEqual({ input: 0.95, output: 3.15 })
})

test("toV2ModelMap keys by config key and preserves modelID", () => {
  const models = loadModels()
  const map = toV2ModelMap(models)
  const keys = Object.keys(map)
  expect(keys.length).toBe(models.length)
  expect(map["deepseek-v4-flash"]).toBeDefined()
  expect(map["deepseek-v4-flash"].modelID).toBe("deepseek/deepseek-v4-flash")
  expect(map["gpt-5.5"].modelID).toBe("gpt-5.5")
})
