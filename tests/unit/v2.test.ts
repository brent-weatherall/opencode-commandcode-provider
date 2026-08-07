import { expect, test } from "bun:test"
import plugin, { id } from "../../v2.js"
import { loadModels, toConfigKey, toV2ModelDraft } from "../../src/models.js"

type Draft = Record<string, unknown>

function makeCatalog() {
  const providers: Record<string, Draft> = {}
  const models: Record<string, Draft> = {}
  return {
    providers,
    models,
    catalog: {
      async transform(transform: (catalog: unknown) => void) {
        transform({
          provider: {
            update(providerID: string, update: (draft: Draft) => void) {
              providers[providerID] ??= {}
              update(providers[providerID]!)
            },
          },
          model: {
            update(providerID: string, modelID: string, update: (draft: Draft) => void) {
              const key = `${providerID}/${modelID}`
              models[key] ??= {}
              update(models[key]!)
            },
          },
        })
      },
    },
  }
}

test("exports a stable plugin id", () => {
  expect(id).toBe("commandcode-go-opencode-provider")
  expect(plugin.id).toBe("commandcode-go-opencode-provider")
})

test("plugin has a setup function", () => {
  expect(typeof plugin.setup).toBe("function")
})

test("setup registers the commandcode provider", async () => {
  const { catalog, providers } = makeCatalog()
  await plugin.setup({ catalog } as never)

  const provider = providers["commandcode"]
  expect(provider).toBeDefined()
  expect(provider.name).toBe("Command Code")
  expect(provider.package).toBe("aisdk:commandcode-go-opencode-provider")
  expect(provider.settings).toEqual({ baseURL: "https://api.commandcode.ai" })
})

test("setup preserves user settings overrides", async () => {
  const { catalog, providers } = makeCatalog()
  providers["commandcode"] = {
    settings: { baseURL: "https://proxy.example.com", custom: 1 },
  }
  await plugin.setup({ catalog } as never)

  const provider = providers["commandcode"]
  expect(provider.settings).toEqual({
    baseURL: "https://proxy.example.com",
    custom: 1,
  })
})

test("setup registers every model from models.json", async () => {
  const { catalog, models } = makeCatalog()
  await plugin.setup({ catalog } as never)

  const entries = loadModels()
  expect(Object.keys(models)).toHaveLength(entries.length)

  for (const entry of entries) {
    const key = `commandcode/${toConfigKey(entry.id)}`
    const model = models[key]
    expect(model, `model ${entry.id} should be registered`).toBeDefined()
    expect(model.modelID).toBe(entry.id)
    expect(model.name).toBe(entry.name)
    expect(model.capabilities).toEqual({
      tools: entry.tool_call,
      input: ["text"],
      output: ["text"],
    })
    expect(model.limit).toEqual(entry.limit)
  }
})

test("model drafts match toV2ModelDraft", async () => {
  const { catalog, models } = makeCatalog()
  await plugin.setup({ catalog } as never)

  const entries = loadModels()
  for (const entry of entries) {
    const key = `commandcode/${toConfigKey(entry.id)}`
    expect(models[key]).toEqual(toV2ModelDraft(entry))
  }
})

test("models include cache pricing when declared", async () => {
  const { catalog, models } = makeCatalog()
  await plugin.setup({ catalog } as never)

  const key = `commandcode/claude-haiku-4-5-20251001`
  const model = models[key]
  expect(model.cost).toEqual({
    input: 1,
    output: 5,
    cache: { read: 0.1, write: 1.25 },
  })
})

test("models omit cache when not declared", async () => {
  const { catalog, models } = makeCatalog()
  await plugin.setup({ catalog } as never)

  const key = `commandcode/glm-5`
  const model = models[key]
  expect(model.cost).toEqual({ input: 0.95, output: 3.15 })
})
