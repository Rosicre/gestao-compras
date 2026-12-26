import { useState } from "react";
import {
  availability,
  consolidate,
  deactivate,
  include,
  incompatible,
  origins,
  release,
  report,
  today,
  totals,
  withdraw,
} from "./consolidation";
import { requestCode } from "./flow";
import { quantity } from "./format";
import {
  eligibility,
  suggested,
  sum,
  type Group,
  type Product,
} from "./ledger";
import { button, secondary, panel, History, field, type Context } from "./ui";

function Planner({ ctx }: { ctx: Context }) {
  const { data, role, run } = ctx;
  const [draft, setDraft] = useState<Record<string, string>>({});
  const all = origins(data);
  const selected = all.filter((r) => Object.hasOwn(draft, r.line));
  const proposal = selected.map((r) => ({ ...r, qty: Number(draft[r.line]) }));
  let error = "",
    summary: string[] = [];
  try {
    for (const r of proposal) {
      if (
        r.blocked ||
        !Number.isFinite(r.qty) ||
        r.qty <= 0 ||
        r.qty > r.available
      )
        throw Error("Confira a quantidade de " + r.line + ".");
      sum([r.available, -r.qty]);
    }
    summary = totals(proposal).map(
      ({ item, qty }) =>
        item.name +
        " · " +
        quantity(qty) +
        " " +
        item.unit +
        " · saldo das origens selecionadas " +
        quantity(
          sum([
            ...selected
              .filter((r) => r.item.id === item.id)
              .map((r) => r.available),
            -qty,
          ]),
        ) +
        " " +
        item.unit,
    );
  } catch (e) {
    error = (e as Error).message;
  }
  const blocked = all.filter((r) => r.blocked);
  return (
    <form
      className={panel}
      onSubmit={(e) => {
        e.preventDefault();
        const confirmed = new FormData(e.currentTarget).has("confirm");
        run(
          (d) =>
            consolidate(d, role, proposal, data.groups.length, confirmed).id +
            " formada. Revise os participantes por produto.",
        );
      }}
    >
      <h2>Origens disponíveis</h2>
      <p>
        Marque as linhas e ajuste as quantidades. Separe as urgentes e confira
        as especificações antes de confirmar.
      </p>
      {all
        .filter((r) => !r.blocked)
        .map((r) => {
          const { item, line, available, committed } = r;
          const checked = Object.hasOwn(draft, line);
          const issue = incompatible(selected, r);
          const label =
            requestCode(r.request) + " · " + r.sector + " · " + line;
          return (
            <div
              key={line}
              className="grid items-center gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7rem]"
            >
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-emerald-800"
                  disabled={!!issue}
                  checked={checked}
                  onChange={() => {
                    const next = { ...draft };
                    if (checked) delete next[line];
                    else next[line] = String(available);
                    setDraft(next);
                  }}
                />
                <span>
                  <strong>
                    {item.name} · {item.unit}
                  </strong>{" "}
                  {item.urgent && <b className="text-amber-800">Urgente</b>}{" "}
                  {item.note}
                  <small className="block">{label}</small>
                </span>
              </label>
              <div className="text-xs tabular-nums">
                Válida {quantity(item.qty)} · Comprometida {quantity(committed)}
                <strong className="block text-emerald-900">
                  Disponível {quantity(available)} {item.unit}
                </strong>
                {issue && <span className="text-amber-900">{issue}</span>}
                {checked && !error && (
                  <span>
                    Saldo {quantity(sum([available, -Number(draft[line])]))}{" "}
                    {item.unit}
                  </span>
                )}
              </div>
              <label className="text-xs">
                Proposta ({item.unit})
                <input
                  aria-label={
                    "Proposta de " +
                    item.name +
                    " em " +
                    item.unit +
                    " · " +
                    label
                  }
                  disabled={!checked}
                  type="number"
                  step="any"
                  min="0"
                  max={available}
                  required
                  value={draft[line] ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, [line]: e.target.value })
                  }
                />
              </label>
            </div>
          );
        })}
      <details>
        <summary>Outras origens e impedimentos ({blocked.length})</summary>
        {blocked.map((r) => (
          <p key={r.line} className="border-t border-slate-100 py-1">
            {requestCode(r.request)} · {r.sector} · {r.line} · {r.item.name}{" "}
            {r.item.note} · {quantity(r.item.qty)} {r.item.unit} · {r.blocked} ·
            Comprometida {quantity(r.committed)} · Disponível{" "}
            {quantity(r.available)}
          </p>
        ))}
      </details>
      <div
        aria-live="polite"
        className="rounded-lg bg-emerald-50 p-3 text-emerald-950"
      >
        <strong>Total consolidado</strong>
        {!selected.length && " · Nenhuma origem selecionada"}
        {summary.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {error && <p className="text-red-800">{error}</p>}
      </div>
      <label key={JSON.stringify(draft)} className="flex items-center gap-2">
        <input name="confirm" required type="checkbox" />
        Conferi as origens, urgências, quantidades e saldos.
      </label>
      <button
        className={button + " disabled:opacity-50"}
        disabled={!proposal.length || !!error}
      >
        Confirmar consolidação
      </button>
    </form>
  );
}
function Coverage({
  ctx,
  g,
  item,
  qty,
}: {
  ctx: Context;
  g: Group;
  item: Product;
  qty: number;
}) {
  const { data, role, run } = ctx;
  return (
    <section className="space-y-2">
      <h3 className="font-bold">
        {item.name} {item.note} · {quantity(qty)} {item.unit} · {item.category}
      </h3>
      {data.providers.map((p) => {
        const c = g.participants.find(
          (c) => c.supplier === p.id && c.product === item.id && c.active,
        );
        const basis = eligibility(p, item.id, item.category);
        const known = suggested(p, item.id, item.category);
        const last = c?.reports.at(-1);
        const label = p.name + " · " + item.name + " · " + g.id;
        return (
          <div key={p.id} className="rounded-lg bg-slate-50 p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong>{p.name}</strong>{" "}
                {!p.active && (
                  <span className="inline-block rounded bg-red-100 px-2 py-1 text-xs font-bold text-red-900">
                    Fornecedor inativo
                  </span>
                )}
                {c
                  ? " · Participante · " + c.basis
                  : p.active && " · " + (known ? "Sugerido · " + basis : basis)}
                {c && !p.active && last && (
                  <p className="text-slate-700">
                    <strong>Disponibilidade histórica</strong> ·{" "}
                    {quantity(last.qty)} {item.unit} · Validade informada até{" "}
                    {last.until} (UTC). Sem efeito operacional.
                  </p>
                )}
                {c && p.active && (
                  <p>
                    Disponibilidade {availability(c, qty, today())}{" "}
                    {last &&
                      " · " +
                        quantity(last.qty) +
                        " " +
                        item.unit +
                        " até " +
                        last.until}
                  </p>
                )}
              </div>
              {c ? (
                <button
                  className={secondary}
                  aria-label={"Retirar " + label}
                  onClick={() =>
                    run((d) => {
                      withdraw(d, role, g.id, c.id);
                      return "Participação retirada. Histórico preservado.";
                    })
                  }
                >
                  Retirar
                </button>
              ) : (
                (known || basis === "A confirmar") && (
                  <form
                    className="flex flex-wrap items-center gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const confirmed = new FormData(e.currentTarget).has(
                        "compatible",
                      );
                      run((d) => {
                        include(d, role, g.id, item.id, p.id, confirmed);
                        return label + " incluído.";
                      });
                    }}
                  >
                    {!known && (
                      <label>
                        <input type="checkbox" name="compatible" required />{" "}
                        Confirmo compatibilidade{" "}
                        <span className="sr-only">{label}</span>
                      </label>
                    )}
                    <button
                      className={secondary}
                      aria-label={"Incluir " + label}
                    >
                      Incluir
                    </button>
                  </form>
                )
              )}
            </div>
            {c && p.active && (
              <form
                key={c.id + "-" + c.reports.length}
                className="mt-2 flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run((d) => {
                    report(
                      d,
                      role,
                      g.id,
                      c.id,
                      Number(field(f, "qty")),
                      field(f, "until"),
                    );
                    return "Disponibilidade registrada para " + label;
                  });
                }}
              >
                <label className="w-36">
                  Confirmada ({item.unit})
                  <input
                    aria-label={"Confirmada em " + item.unit + " · " + label}
                    type="number"
                    step="any"
                    name="qty"
                    min="0"
                    max={qty}
                    required
                  />
                </label>
                <label>
                  Válida até (UTC)
                  <input
                    aria-label={"Válida até · " + label}
                    type="date"
                    name="until"
                    min={today()}
                    required
                  />
                </label>
                <button
                  className={button}
                  aria-label={"Registrar disponibilidade · " + label}
                >
                  Registrar
                </button>
                <button
                  type="button"
                  className="text-red-800 underline"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Simular inativação de " +
                          p.name +
                          " em toda a demonstração até restaurar os exemplos?",
                      )
                    )
                      run((d) => {
                        deactivate(d, role, p.id);
                        return (
                          p.name + " inativo. Pedidos e histórico preservados."
                        );
                      });
                  }}
                >
                  Simular inativação de {p.name}
                </button>
              </form>
            )}
          </div>
        );
      })}
    </section>
  );
}
function Review({ ctx, g }: { ctx: Context; g: Group }) {
  const rows = totals(g.parcels.filter((p) => p.state === "Reservada"));
  return (
    <article className={panel}>
      <h2>
        {g.id} · {g.parcels[0].item.urgent ? "Urgente" : "Regular"} ·{" "}
        {rows.length ? "Em formação" : "Sem reservas"}
      </h2>
      {g.parcels.map((p) => (
        <div
          key={p.id}
          className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2"
        >
          <span>
            {requestCode(p.request)} · {p.sector} · {p.line} · {p.item.name}{" "}
            {p.item.note} · {quantity(p.qty)} {p.item.unit} · {p.state}
          </span>
          {p.state === "Reservada" && (
            <details>
              <summary>Liberar {p.id}</summary>
              <p>Retire primeiro os participantes deste produto.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const reason = field(new FormData(e.currentTarget), "reason");
                  ctx.run((d) => {
                    release(d, ctx.role, g.id, p.id, reason);
                    return p.id + " liberada.";
                  });
                }}
              >
                <label>
                  Motivo da liberação
                  <input required name="reason" />
                </label>
                <button className={secondary}>Confirmar liberação</button>
              </form>
            </details>
          )}
        </div>
      ))}
      <History history={g.history} />
      {rows.length > 0 && (
        <p>
          Convenção experimental por produto. Sem confirmação vigente, a
          disponibilidade é desconhecida. Informe zero para indisponível ou até
          o total para cobertura parcial ou integral. Validade inclusiva em UTC.
        </p>
      )}
      {rows.map((r) => (
        <Coverage key={r.item.id} ctx={ctx} g={g} {...r} />
      ))}
    </article>
  );
}
export function Needs({ ctx }: { ctx: Context }) {
  const groups = ctx.data.groups;
  const [view, setView] = useState(groups.at(-1)?.id ?? "");
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {[{ id: "" }, ...groups].map((g) => (
          <button
            key={g.id}
            className={view === g.id ? button : secondary}
            aria-pressed={view === g.id}
            onClick={() => setView(g.id)}
          >
            {g.id || "Nova consolidação"}
          </button>
        ))}
      </div>
      {view ? (
        <Review key={view} ctx={ctx} g={groups.find((g) => g.id === view)!} />
      ) : (
        <Planner ctx={ctx} />
      )}
    </>
  );
}
