import { quantity } from "./format";
import { useState } from "react";
import {
  CATALOG,
  submitReq,
  requestCode,
  decideReq,
  visibleRequests,
  type RequestRow,
} from "./flow";
import {
  Badge,
  History,
  List,
  button,
  secondary,
  field,
  panel,
  type Context,
} from "./ui";

function Editor({ ctx, row }: { ctx: Context; row?: RequestRow }) {
  const products = CATALOG.filter((p) => p.status === "active");
  const [lines, setLines] = useState(
    row?.items.map((i) => i.id) ?? [products[0].id],
  );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        ctx.run((d) => {
          const sent = submitReq(
            d,
            ctx.role,
            lines.map((id) => ({
              id,
              qty: Number(field(f, "qty" + id)),
              note: field(f, "note" + id),
              urgent: f.has("urgent" + id),
            })),
            row?.n,
          );
          return requestCode(sent.n) + " enviada para aprovação.";
        });
      }}
    >
      <p>
        Mariana Alves · Cozinha · Nesta simulação, use uma linha por produto.
      </p>
      <table className="w-full text-left max-md:block md:table-fixed">
        <caption className="sr-only">Itens da solicitação</caption>
        <thead className="bg-slate-100 text-xs text-slate-700 max-md:sr-only [&_th]:p-2">
          <tr>
            <th scope="col" className="w-[32%]">
              Produto
            </th>
            <th scope="col" className="w-16">
              Unid.
            </th>
            <th scope="col" className="w-28">
              Quantidade
            </th>
            <th scope="col">Observação</th>
            <th scope="col" className="w-20">
              Ação
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 max-md:block">
          {lines.map((id, index) => {
            const product = products.find((p) => p.id === id)!;
            const original = row?.items.find((i) => i.id === id);
            return (
              <tr
                key={id}
                className="even:bg-slate-50 max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:items-center max-md:py-2 [&_td]:px-1 [&_td]:py-1"
              >
                <td className="min-w-0">
                  <select
                    aria-label={"Produto do item " + (index + 1)}
                    className="w-full"
                    value={id}
                    onChange={(e) =>
                      setLines(
                        lines.map((v, i) => (i === index ? e.target.value : v)),
                      )
                    }
                  >
                    {products.map((p) => (
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={lines.includes(p.id) && id !== p.id}
                      >
                        {p.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="text-center text-slate-600">{product.unit}</td>
                <td>
                  <input
                    className="w-20 tabular-nums md:w-full"
                    aria-label={
                      "Quantidade de " + product.name + " em " + product.unit
                    }
                    placeholder="Qtd."
                    name={"qty" + id}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    required
                    defaultValue={original?.qty}
                  />
                </td>
                <td className="col-span-2">
                  <input
                    className="w-full"
                    aria-label={"Observação de " + product.name}
                    placeholder="Observação"
                    name={"note" + id}
                    defaultValue={original?.note}
                  />
                  <label className="flex items-center gap-1 text-xs">
                    <input
                      type="checkbox"
                      name={"urgent" + id}
                      defaultChecked={original?.urgent}
                    />{" "}
                    Urgente <span className="sr-only">{product.name}</span>
                  </label>
                </td>
                <td>
                  <button
                    type="button"
                    className="min-h-10 px-1 font-semibold text-red-800 hover:underline disabled:cursor-default disabled:text-slate-500"
                    disabled={lines.length === 1}
                    aria-label={"Remover " + product.name}
                    onClick={() => setLines(lines.filter((v) => v !== id))}
                  >
                    Remover
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="flex flex-wrap gap-3">
        {lines.length < products.length && (
          <button
            className={secondary}
            type="button"
            onClick={() =>
              setLines([
                ...lines,
                products.find((p) => !lines.includes(p.id))!.id,
              ])
            }
          >
            Adicionar item
          </button>
        )}
        <button className={button}>
          {row ? "Reenviar" : "Enviar solicitação"}
        </button>
      </div>
    </form>
  );
}
export function Requests({
  ctx,
  review = false,
}: {
  ctx: Context;
  review?: boolean;
}) {
  const { data, role, run } = ctx;
  const rows = visibleRequests(data, role).filter(
    (r) => !review || r.status === "Aguardando aprovação",
  );
  return (
    <>
      {role === "requester" && (
        <details className={panel}>
          <summary>+ Nova solicitação</summary>
          <Editor ctx={ctx} />
        </details>
      )}
      <List
        rows={rows.map((r) => {
          const id = requestCode(r.n);
          const pending = r.status === "Aguardando aprovação";
          const approved =
            r.status === "Aprovada" &&
            !data.rounds.some((q) => q.request === r.n);
          const correct = ["Rejeitada", "Devolvida para correção"].includes(
            r.status,
          );
          const manager = role === "manager";
          return {
            id,
            status: r.status,
            search: [
              id,
              r.sector,
              r.person,
              ...r.items.map((i) => i.name),
            ].join(" "),
            body: (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2>{id}</h2>
                  <Badge state={r.status} />
                </div>
                <p>
                  {r.sector} · {r.person} · {r.date}
                </p>
                <table className="w-full text-left tabular-nums [&_td]:p-1.5 [&_th]:p-1.5">
                  <caption className="sr-only">Itens de {id}</caption>
                  <thead className="bg-slate-100 text-xs">
                    <tr>
                      <th scope="col">Produto</th>
                      <th scope="col">Unid.</th>
                      <th scope="col" className="text-right">
                        Qtd.
                      </th>
                      <th scope="col">Observação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {r.items.map((i) => (
                      <tr key={i.id}>
                        <th scope="row" className="font-medium">
                          {i.name} {i.urgent && "· Urgente"}
                        </th>
                        <td>{i.unit}</td>
                        <td className="text-right font-semibold">
                          {quantity(i.qty)}
                        </td>
                        <td>{i.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <History history={r.history} />
                {role === "requester" && correct && (
                  <details>
                    <summary>Corrigir e reenviar</summary>
                    <Editor ctx={ctx} row={r} />
                  </details>
                )}
                {((manager && (pending || approved)) ||
                  (role === "requester" &&
                    (pending || approved || correct))) && (
                  <form
                    className="space-y-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const next = (
                        e.nativeEvent as SubmitEvent
                      ).submitter?.getAttribute("value");
                      if (!next) return;
                      const reason = field(
                        new FormData(e.currentTarget),
                        "reason",
                      );
                      run((d) => {
                        decideReq(d, role, r.n, next, reason);
                        return id + " · " + next;
                      });
                    }}
                  >
                    <label>
                      Justificativa (obrigatória exceto para aprovação)
                      <textarea name="reason" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {manager ? (
                        <>
                          {pending && (
                            <>
                              <button className={button} value="Aprovada">
                                Aprovar necessidade
                              </button>
                              <button className={secondary} value="Rejeitada">
                                Rejeitar
                              </button>
                            </>
                          )}
                          <button
                            className={secondary}
                            value="Devolvida para correção"
                          >
                            Devolver para correção
                          </button>
                        </>
                      ) : (
                        <button className={secondary} value="Cancelada">
                          Cancelar solicitação
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </>
            ),
          };
        })}
      />
    </>
  );
}
