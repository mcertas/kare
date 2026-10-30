import type { Command } from "./command";
import type { KareDocument } from "./document";

/** Tek bir undo adımı. Aynı transaction'a ait komutlar tek adımda birleşir (ör. sürükleme). */
export interface HistoryEntry {
  readonly label: string;
  readonly commands: readonly Command[];
  readonly transaction: string | undefined;
}

export interface HistoryState {
  readonly doc: KareDocument;
  readonly past: readonly HistoryEntry[];
  readonly future: readonly HistoryEntry[];
}

export function createHistory(doc: KareDocument): HistoryState {
  return { doc, past: [], future: [] };
}

/**
 * Komutu uygular ve geçmişe ekler. `transaction` verilirse ve son adım aynı transaction'a
 * aitse, komut o adıma eklenir; böylece bir sürükleme boyunca gelen yüzlerce komut tek
 * undo adımı olur. Her yeni komut redo yığınını temizler.
 */
export function execute(state: HistoryState, command: Command, transaction?: string): HistoryState {
  const doc = command.apply(state.doc);
  const last = state.past.at(-1);

  if (transaction !== undefined && last?.transaction === transaction) {
    const merged: HistoryEntry = { ...last, commands: [...last.commands, command] };
    return { doc, past: [...state.past.slice(0, -1), merged], future: [] };
  }

  const entry: HistoryEntry = { label: command.label, commands: [command], transaction };
  return { doc, past: [...state.past, entry], future: [] };
}

export function undo(state: HistoryState): HistoryState {
  const entry = state.past.at(-1);
  if (!entry) return state;
  const doc = entry.commands.reduceRight((d, command) => command.revert(d), state.doc);
  return { doc, past: state.past.slice(0, -1), future: [entry, ...state.future] };
}

export function redo(state: HistoryState): HistoryState {
  const entry = state.future[0];
  if (!entry) return state;
  const doc = entry.commands.reduce((d, command) => command.apply(d), state.doc);
  return { doc, past: [...state.past, entry], future: state.future.slice(1) };
}

export function canUndo(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}
