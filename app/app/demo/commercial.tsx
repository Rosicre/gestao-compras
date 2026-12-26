import { Matrix } from "./matrix";
import { money, quantity } from "./format";
import {
  SUPPLIERS,
  availableItems,
  authorizeOrders,
  closeRound,
  getReq,
  orderCode,
  requestCode,
  roundCode,
  selections,
  startRound,
  type Round,
} from "./flow";
import {
  Badge,
  History,
  List,
  button,
  field,
  panel,
  picked,
  supplier,
  type Context,
} from "./ui";

export function Choices({
  ctx,
  authorize = false,
}: {
  ctx: Context;
  authorize?: boolean;
}) {
  const { data, role, run } = ctx;
  const forms = data.req
    .map((r) => {
      if (!["Aprovada", "Em cotação"].includes(r.status)) return null;
      const selected = selections(data, r.n);
      const items = authorize
        ? r.items.filter((i) => selected[i.id])
        : availableItems(data, r.n);
      if (!items.length) return null;
      return (
        <form
          key={r.n}
          className={panel}
          onSubmit={(e) => {
            e.preventDefault();
            const ids = picked(new FormData(e.currentTarget));
            run((d) =>
              authorize
                ? "Pedidos formalizados · " +
                  authorizeOrders(d, role, r.n, ids)
                    .map((o) => orderCode(o.n))
                    .join(", ")
                : roundCode(startRound(d, role, r.n, ids).n) + " iniciada.",
            );
          }}
        >
          <h2>
            {requestCode(r.n)} · {r.sector}
          </h2>
          {items.map((i) => {
            const s = selected[i.id];
            const inactive =
              authorize &&
              data.providers.some((p) => !p.active && p.id === s.supplier);
            return (
              <label
                key={i.id}
                className="flex items-start gap-3 rounded-lg bg-slate-50 p-2"
              >
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-emerald-800"
                  name="chosen"
                  disabled={inactive}
                  value={i.id}
                />
                <span>
                  {i.name} · {quantity(i.qty)} {i.unit}
                  {authorize && (
                    <>
                      <br />
                      {roundCode(s.round)} · {supplier(s.supplier)} ·{" "}
                      {money(s.price)}/{i.unit} · Total {money(i.qty * s.price)}
                      <br />
                      {s.condition || "Condições não informadas"}{" "}
                      {inactive && "· Inativo, revisão comercial pendente"}
                    </>
                  )}
                </span>
              </label>
            );
          })}
          <button className={button}>
            {authorize
              ? "Autorizar compra dos itens selecionados"
              : "Iniciar cotação dos itens selecionados"}
          </button>
        </form>
      );
    })
    .filter(Boolean);
  return forms.length ? (
    forms
  ) : (
    <p className={panel}>
      Nenhum item disponível para {authorize ? "autorização" : "cotação"}.
    </p>
  );
}

export function Comparison({ q, ctx }: { q: Round; ctx: Context }) {
  const { data, role, run } = ctx;
  const editable = q.open && role === "buyer";
  const items = getReq(data, q.request).items.filter((i) =>
    q.products.includes(i.id),
  );
  function finish(form: HTMLFormElement | null) {
    if (!form?.reportValidity()) return;
    const f = new FormData(form);
    const slots: Round["slots"] = {};
    for (const id of q.products) {
      const offers = SUPPLIERS.flatMap((s) => {
        const raw = field(f, id + s.id);
        return raw ? [{ supplier: s.id, price: Number(raw) }] : [];
      });
      slots[id] = {
        offers,
        selected: field(f, id),
        result: offers.length ? "valid" : "none",
      };
    }
    run((d) => {
      closeRound(d, role, q.n, slots, field(f, "condition"));
      return "Rodada encerrada. A gerência pode autorizar os itens selecionados.";
    });
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>
          {roundCode(q.n)} · {requestCode(q.request)}
        </h2>
        <Badge state={q.open ? "Em andamento" : "Encerrada"} />
      </div>
      {editable && (
        <p>
          Informe preços unitários em reais. O menor preço é destacado sem
          selecionar o fornecedor. Itens sem seleção podem voltar a outra
          rodada.
        </p>
      )}
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <Matrix
          items={items}
          round={q}
          editable={editable}
          inactive={data.providers.filter((p) => !p.active).map((p) => p.id)}
        />
        {editable ? (
          <>
            <label>
              Condições comerciais da rodada
              <textarea
                name="condition"
                placeholder="Prazo, frete e pagamento fictícios"
              />
            </label>
            <button
              type="button"
              className={button}
              onClick={(e) => finish(e.currentTarget.form)}
            >
              Encerrar rodada
            </button>
          </>
        ) : (
          <p>{q.condition}</p>
        )}
      </form>
      <History history={q.history} />
    </>
  );
}
export function Quotes({ ctx }: { ctx: Context }) {
  return (
    <>
      {ctx.role === "buyer" && (
        <>
          <h2>Itens disponíveis para cotação</h2>
          <Choices ctx={ctx} />
        </>
      )}
      <h2>Rodadas e comparação de ofertas</h2>
      <List
        rows={ctx.data.rounds
          .slice()
          .reverse()
          .map((q) => ({
            id: roundCode(q.n),
            status: q.open ? "Em andamento" : "Encerrada",
            search: [
              roundCode(q.n),
              requestCode(q.request),
              ...getReq(ctx.data, q.request).items.map((i) => i.name),
            ].join(" "),
            body: <Comparison q={q} ctx={ctx} />,
          }))}
      />
    </>
  );
}
