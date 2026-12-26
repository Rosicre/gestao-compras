import { useState, type ReactNode } from "react";
import { SUPPLIERS, type Demo, type Role, type Tracked } from "./flow";

export type Context = {
  data: Demo;
  role: Role;
  run: (change: (copy: Demo) => string) => void;
};
export const supplier = (id: string) =>
  SUPPLIERS.find((s) => s.id === id)?.name;
export const field = (f: FormData, id: string) =>
  String(f.get(id) ?? "").trim();
export const picked = (f: FormData) => f.getAll("chosen").map(String);
export const panel =
  "min-w-0 rounded-xl bg-white border border-slate-200 p-3 sm:p-4 shadow-sm space-y-3";
export const button =
  "rounded-lg bg-[#176b51] px-4 py-2.5 font-semibold text-white hover:bg-emerald-900";
export const secondary =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50";
export const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
export function History({ history }: Tracked) {
  return (
    <details>
      <summary>Histórico ({history.length})</summary>
      <ol className="ml-2 space-y-3 border-l-2 border-emerald-200 pl-4">
        {history.map((h, i) => (
          <li key={i}>
            {h.text}
            <small className="block text-slate-600">
              {h.actor} · {h.time}
            </small>
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Badge({ state }: { state: string }) {
  const color = /Rejeitada|Cancelada|Devolvida/.test(state)
    ? "bg-red-50 text-red-800"
    : /aguardando|Aguardando|parcial|andamento/.test(state)
      ? "bg-amber-50 text-amber-900"
      : state === "Em cotação"
        ? "bg-blue-50 text-blue-800"
        : "bg-emerald-50 text-emerald-800";
  return (
    <span
      className={
        "inline-block rounded-full px-3 py-1 text-xs font-semibold " + color
      }
    >
      {state}
    </span>
  );
}
export function List({
  rows,
}: {
  rows: { id: string; search: string; status: string; body: ReactNode }[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const states = [...new Set(rows.map((r) => r.status))];
  const active = states.includes(filter) ? filter : "";
  const visible = rows.filter(
    (r) =>
      (!active || r.status === active) &&
      r.search.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <input
          className="flex-1 basis-52"
          type="search"
          placeholder="Buscar por código ou nome"
          aria-label="Buscar por código ou nome"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {states.length > 0 && states[0] && (
          <select
            aria-label="Filtrar por situação"
            value={active}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todas as situações</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
      </div>
      {visible.length ? (
        visible.map((r) => (
          <article key={r.id} className={panel}>
            {r.body}
          </article>
        ))
      ) : (
        <p role="status" className={panel}>
          Nenhum registro encontrado.
        </p>
      )}
    </>
  );
}
