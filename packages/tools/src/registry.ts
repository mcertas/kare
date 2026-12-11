import type { Tool } from "./tool";

/** Araçlar burada kayıtlıdır; yeni araç eklemek editörü değiştirmeyi gerektirmez. */
export interface ToolRegistry {
  register(tool: Tool): void;
  get(id: string): Tool | undefined;
  list(): readonly Tool[];
}

export function createToolRegistry(tools: readonly Tool[] = []): ToolRegistry {
  const byId = new Map<string, Tool>();

  const registry: ToolRegistry = {
    register(tool) {
      if (byId.has(tool.id)) throw new Error(`Tool already registered: ${tool.id}`);
      // Kısayolsuz araçlar ("") çakışmaz.
      const clash = tool.shortcut
        ? [...byId.values()].find((t) => t.shortcut === tool.shortcut)
        : undefined;
      if (clash) throw new Error(`Shortcut "${tool.shortcut}" is already used by tool ${clash.id}`);
      byId.set(tool.id, tool);
    },
    get: (id) => byId.get(id),
    list: () => [...byId.values()],
  };

  for (const tool of tools) registry.register(tool);
  return registry;
}
