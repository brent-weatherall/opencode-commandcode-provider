import { loadModels, toConfigKey, toV1ModelConfig } from "./src/models.js"

/**
 * Legacy OpenCode V1 plugin entrypoint.
 *
 * The default export is a factory returning a `{ config, auth }` hook object,
 * which the V1 runtime uses to inject the `provider.commandcode` block and
 * register the API-key auth method. This entrypoint is kept for V1 users.
 *
 * @deprecated OpenCode V2 uses the `./v2` entrypoint instead.
 */
export default async function commandcodePlugin() {
  return {
    config: async (config: Record<string, unknown>) => {
      const providers = config.provider as Record<string, Record<string, unknown>> | undefined
      if (!providers) {
        (config as Record<string, unknown>).provider = { commandcode: {} }
      }
      const cc = ((config as Record<string, unknown>).provider as Record<string, Record<string, unknown>>)?.commandcode as Record<string, unknown> | undefined
      if (!cc) return

      if (!cc.npm) cc.npm = "commandcode-go-opencode-provider"
      if (!cc.name) cc.name = "Command Code"
      if (!cc.env) cc.env = ["COMMANDCODE_API_KEY"]

      if (!cc.models) {
        const models = loadModels()
        const modelsObj: Record<string, unknown> = {}
        for (const entry of models) {
          modelsObj[toConfigKey(entry.id)] = toV1ModelConfig(entry)
        }
        cc.models = modelsObj
      }
    },

    auth: {
      provider: "commandcode",
      methods: [
        {
          type: "api",
          label: "API Key",
          authorize: async (inputs: Record<string, unknown> | undefined) => {
            const rawKey = inputs?.key
            if (typeof rawKey !== "string") return { type: "failed" as const }
            const key = rawKey.trim()
            if (!key) return { type: "failed" as const }
            return { type: "success" as const, key }
          },
        },
      ],
      loader: async (getAuth: () => Promise<{ type: string; key?: string } | null>) => {
        try {
          const auth = await getAuth()
          if (!auth) return {}
          if (auth.type === "api" && auth.key) return { apiKey: auth.key }
          return {}
        } catch {
          return {}
        }
      },
    },
  }
}
