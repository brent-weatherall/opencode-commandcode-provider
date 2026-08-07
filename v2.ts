import { loadModels, toConfigKey, toV2ModelDraft } from "./src/models.js"

export const id = "commandcode-go-opencode-provider"

export interface CatalogDraft {
  provider: {
    update(providerID: string, update: (draft: Record<string, unknown>) => void): void
  }
  model: {
    update(
      providerID: string,
      modelID: string,
      update: (draft: Record<string, unknown>) => void,
    ): void
  }
}

export interface V2PluginContext {
  catalog: {
    transform(
      transform: (catalog: CatalogDraft) => void | Promise<void>,
    ): Promise<void>
  }
}

/**
 * OpenCode V2 plugin entrypoint.
 *
 * V2 loads a plugin from the module's default export, which must be an object
 * with a unique `id` and a `setup` function. `setup` registers the Command
 * Code provider and its model catalog through `ctx.catalog.transform`, so V2
 * users get auto-discovery with no hand-written model list:
 *
 * ```json
 * {
 *   "plugins": ["commandcode-go-opencode-provider/v2"]
 * }
 * ```
 */
export default {
  id,
  setup: async (ctx: V2PluginContext): Promise<void> => {
    await ctx.catalog.transform((catalog) => {
      catalog.provider.update("commandcode", (draft) => {
        draft.name = "Command Code"
        draft.package = "aisdk:commandcode-go-opencode-provider"
        draft.settings = {
          baseURL: "https://api.commandcode.ai",
          ...(typeof draft.settings === "object" && draft.settings !== null
            ? (draft.settings as Record<string, unknown>)
            : {}),
        }
      })

      for (const entry of loadModels()) {
        catalog.model.update("commandcode", toConfigKey(entry.id), (draft) => {
          const model = toV2ModelDraft(entry)
          draft.modelID = model.modelID
          draft.name = model.name
          draft.capabilities = model.capabilities
          draft.limit = model.limit
          draft.cost = model.cost
        })
      }
    })
  },
}
