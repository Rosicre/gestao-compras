import { money, quantity } from "./format";
import {
  balance,
  advanceOrder,
  orderCode,
  receiveOrder,
  requestCode,
  roundCode,
  statusOrder,
  type Order,
} from "./flow";
import {
  Badge,
  History,
  List,
  button,
  field,
  grid,
  supplier,
  type Context,
} from "./ui";

export const hasDelivery = (o: Order) =>
  ["confirmed", "partial", "received"].includes(o.state);
export const hasIssue = (o: Order) =>
  o.receipts.some((r) => r.items.some((i) => i.divergent > 0));

// Compara o valor decimal antes e depois da conversão, aceitando grafias
// equivalentes como 0.0100 e 1e-2 sem confundir um excesso com o saldo exato.
function normalizedDecimal(raw: string) {
  const [base, exponent = "0"] = raw.split(/[eE]/);
  const [integer, fraction = ""] = base.split(".");
  const digits = (integer + fraction).replace(/^0+/, "");
  if (!digits) return "0";
  const position = digits.length - fraction.length + Number(exponent);
  return digits.replace(/0+$/, "") + "e" + position;
}

export function receiptEntries(form: FormData, pending: Order["items"]) {
  function readQuantity(name: string) {
    const raw = field(form, name);
    if (!/^-?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?$/i.test(raw)) return NaN;
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) return NaN;
    if (
      normalizedDecimal(raw.replace(/^-/, "")) !==
      normalizedDecimal(String(value))
    )
      return NaN;
    return value;
  }
  return pending.map(({ id }) => ({
    id,
    received: readQuantity("received" + id),
    accepted: readQuantity("accepted" + id),
    category: field(form, "category" + id),
    reason: field(form, "reason" + id),
  }));
}

function Milestones({ order }: { order: Order }) {
  const confirmed = hasDelivery(order);
  const complete = order.state === "received";
  const partial =
    order.state === "partial" ||
    order.receipts
      .slice(0, -1)
      .some((r) => r.items.some((i) => i.accepted > 0));
  const steps: [string, boolean][] = [
    ["Pedido autorizado", true],
    ["Envio registrado", order.state !== "waiting"],
    ["Confirmação registrada", confirmed],
    ["Recebimento parcial", partial],
    ["Recebimento integral", complete],
  ];
  return (
    <div className="space-y-2">
      <ol
        aria-label="Progresso do pedido"
        className="grid gap-1 text-xs font-semibold sm:grid-cols-3 xl:grid-cols-5"
      >
        {steps.map(([title, done]) => {
          const skipped =
            complete && !partial && title === "Recebimento parcial";
          return (
            <li
              key={title}
              className={
                "rounded-md px-2 py-2 " +
                (done
                  ? "bg-emerald-100 text-emerald-950"
                  : "bg-slate-100 text-slate-600")
              }
            >
              <span aria-hidden="true">
                {done ? "✓ " : skipped ? "– " : "○ "}
              </span>
              <span className="sr-only">
                {done ? "Concluído · " : skipped ? "" : "Não registrado · "}
              </span>
              {title}
              {skipped && " · Não se aplica"}
            </li>
          );
        })}
      </ol>
      {hasIssue(order) && (
        <p className="rounded-md bg-amber-100 px-3 py-2 font-semibold text-amber-950">
          Divergência registrada no histórico
        </p>
      )}
    </div>
  );
}
function Progress({
  ctx,
  o,
  receiving,
}: {
  ctx: Context;
  o: Order;
  receiving: boolean;
}) {
  const { run, role } = ctx;
  if (
    role !== "buyer" ||
    o.state === "received" ||
    receiving !== hasDelivery(o)
  )
    return null;
  const pending = o.items.filter((i) => balance(i) > 0);
  const sending = o.state === "waiting";
  return (
    <form
      className="space-y-3"
      noValidate={receiving}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const evidence = field(f, "evidence");
        run((d) => {
          if (receiving)
            receiveOrder(d, role, o.n, receiptEntries(f, pending), evidence);
          else
            advanceOrder(d, role, o.n, sending ? "send" : "confirm", evidence);
          return orderCode(o.n) + " · Registro simulado concluído.";
        });
      }}
    >
      {receiving && (
        <>
          <p>
            Preencha as duas quantidades em cada linha. Digite 0 se nada foi
            aceito. Apenas a quantidade aceita reduz o saldo. Classifique e
            informe o motivo de qualquer recusa.
          </p>
          {pending.map((i) => (
            <fieldset
              key={i.id}
              className="grid min-w-0 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-2"
            >
              <legend>
                {i.name} · saldo {quantity(balance(i))} {i.unit}
              </legend>
              <label>
                Recebida
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  name={"received" + i.id}
                />
              </label>
              <label>
                Aceita
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  required
                  name={"accepted" + i.id}
                />
              </label>
              <label>
                Divergência
                <select name={"category" + i.id}>
                  <option value="">Nenhuma</option>
                  {[
                    "Quantidade divergente",
                    "Produto incorreto",
                    "Avaria",
                    "Entrega incompleta",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Motivo
                <input name={"reason" + i.id} />
              </label>
            </fieldset>
          ))}
        </>
      )}
      <label>
        Referência fictícia{" "}
        {receiving ? "da entrega" : sending ? "do envio" : "da confirmação"}
        <input required name="evidence" />
      </label>
      <button className={button}>
        {receiving
          ? "Registrar recebimento"
          : sending
            ? "Registrar envio"
            : "Registrar confirmação"}
      </button>
    </form>
  );
}

export function Orders({
  ctx,
  mode,
}: {
  ctx: Context;
  mode: "Pedidos" | "Recebimentos" | "Divergências";
}) {
  const issues = mode === "Divergências";
  const orders = ctx.data.orders
    .slice()
    .reverse()
    .filter((o) =>
      issues ? hasIssue(o) : mode === "Pedidos" || hasDelivery(o),
    );
  return (
    <List
      rows={orders.map((o) => {
        const id = orderCode(o.n);
        const status = statusOrder[o.state];
        return {
          id,
          status,
          search: [
            id,
            requestCode(o.request),
            supplier(o.supplier),
            ...o.items.map((i) => i.name),
          ].join(" "),
          body: (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2>
                  {id} · {supplier(o.supplier)}
                </h2>
                <Badge state={status} />
              </div>
              <p>
                {requestCode(o.request)} · Total{" "}
                <strong>
                  {money(o.items.reduce((sum, i) => sum + i.qty * i.price, 0))}
                </strong>
              </p>
              <Milestones order={o} />
              <div className={grid}>
                {o.items.map((i) => (
                  <div key={i.id} className="rounded-lg bg-slate-50 p-3">
                    <strong>{i.name}</strong> · {roundCode(i.round)}
                    <p>
                      Solicitado {quantity(i.qty)} {i.unit} × {money(i.price)}
                    </p>
                    <p>
                      Aceito {quantity(i.accepted)} {i.unit} · Saldo{" "}
                      {quantity(balance(i))} {i.unit}
                    </p>
                    <progress
                      className="mt-1 h-2 w-full accent-emerald-700"
                      max={i.qty}
                      value={i.accepted}
                      aria-label={"Quantidade aceita de " + i.name}
                      aria-valuetext={
                        quantity(i.accepted) +
                        " de " +
                        quantity(i.qty) +
                        " " +
                        i.unit
                      }
                    />
                    <p className="text-xs text-slate-600">{i.condition}</p>
                  </div>
                ))}
              </div>
              {o.receipts.map((r, index) => (
                <div
                  key={index}
                  className="space-y-1 border-l-2 border-emerald-600 pl-3"
                >
                  <strong>{r.evidence}</strong> · {r.actor} · {r.time}
                  {r.items.map((i) => {
                    const product = o.items.find((p) => p.id === i.id);
                    return (
                      <div key={i.id}>
                        {product?.name} · Recebido {quantity(i.received)}{" "}
                        {product?.unit} · Aceito {quantity(i.accepted)}{" "}
                        {product?.unit}
                        {i.divergent > 0 && (
                          <p className="rounded bg-red-50 p-2 text-red-900">
                            Divergência de {quantity(i.divergent)}{" "}
                            {product?.unit} · {i.category} · {i.reason}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
              <History history={o.history} />
              {!issues && (
                <Progress
                  key={o.state + o.receipts.length}
                  ctx={ctx}
                  o={o}
                  receiving={mode === "Recebimentos"}
                />
              )}
            </>
          ),
        };
      })}
    />
  );
}
