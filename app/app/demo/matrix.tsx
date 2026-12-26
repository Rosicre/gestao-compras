import { useState } from "react";
import { money, quantity } from "./format";
import { SUPPLIERS, type RequestRow, type Round } from "./flow";

type Slot = Round["slots"][string];
type Product = RequestRow["items"][number];

export function lowestPrice(prices: number[]) {
  const valid = prices.filter((price) => Number.isFinite(price) && price > 0);
  return valid.length ? Math.min(...valid) : undefined;
}

function OfferRow({
  item,
  slot,
  editable,
  inactive = [],
}: {
  item: Product;
  slot?: Slot;
  editable: boolean;
  inactive?: string[];
}) {
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [choice, setChoice] = useState("");
  const selected = slot?.selected ?? choice;
  const columns = SUPPLIERS.map((s) => ({
    ...s,
    price: slot
      ? slot.offers.find((o) => o.supplier === s.id)?.price
      : prices[s.id],
  }));
  const lowest = lowestPrice(
    columns.flatMap((c) => (c.price === undefined ? [] : [c.price])),
  );
  return (
    <tr className="align-top">
      <th
        scope="row"
        className="sticky left-0 z-10 w-32 min-w-28 bg-slate-50 p-2 text-left shadow-sm"
      >
        {item.name}
        <span className="block font-normal">
          {quantity(item.qty)} {item.unit}
        </span>
        {editable ? (
          <button
            type="button"
            className="mt-2 py-1 text-xs font-semibold text-emerald-800 underline"
            onClick={() => setChoice("")}
            disabled={!choice}
          >
            {choice ? "Limpar seleção" : "Sem seleção"}
          </button>
        ) : (
          !selected && (
            <span className="mt-2 block text-xs text-slate-600">
              Sem seleção
            </span>
          )
        )}
      </th>
      {columns.map(({ id, name, price }) => {
        if (editable && inactive.includes(id))
          return (
            <td className="p-2" key={id}>
              Inativo
            </td>
          );
        const valid =
          price !== undefined && Number.isFinite(price) && price > 0;
        const best = valid && price === lowest;
        const chosen = selected === id;
        return (
          <td
            key={id}
            className={
              "min-w-40 space-y-1 border-l border-slate-200 p-2 " +
              (chosen
                ? "bg-blue-50 ring-2 ring-inset ring-blue-600"
                : best
                  ? "bg-emerald-50"
                  : "")
            }
          >
            {editable && (
              <input
                type="number"
                name={item.id + id}
                aria-label={item.name + " · " + name + " · R$ por " + item.unit}
                inputMode="decimal"
                step="0.01"
                className="w-full text-right"
                placeholder="R$ / unid."
                onChange={(e) => {
                  const input = e.currentTarget;
                  const next = { ...prices };
                  if (!input.value && !input.validity.badInput) delete next[id];
                  else
                    next[id] = input.validity.valid ? input.valueAsNumber : NaN;
                  setPrices(next);
                }}
              />
            )}
            <div aria-live="polite" className="space-y-1">
              {valid ? (
                <>
                  <p>
                    {money(price)}/{item.unit}
                  </p>
                  <p className="font-semibold">
                    Total {money(price * item.qty)}
                  </p>
                </>
              ) : (
                <p
                  className={
                    price === undefined ? "text-slate-600" : "text-red-800"
                  }
                >
                  {price === undefined ? "Sem oferta" : "Preço inválido"}
                </p>
              )}
              {best && (
                <span className="inline-block rounded bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-900">
                  Menor preço
                </span>
              )}
            </div>
            {editable ? (
              <label className="flex min-h-9 items-center gap-1 whitespace-nowrap text-blue-900">
                <input
                  type="radio"
                  className="size-4 shrink-0 accent-blue-700"
                  name={item.id}
                  value={id}
                  disabled={!valid && !chosen}
                  checked={chosen}
                  onChange={() => setChoice(id)}
                />
                {chosen ? "Selecionado" : "Selecionar"}
                <span className="sr-only">
                  {" "}
                  {name} para {item.name}
                </span>
              </label>
            ) : (
              chosen && <strong className="text-blue-900">Selecionado</strong>
            )}
          </td>
        );
      })}
    </tr>
  );
}

export function Matrix({
  items,
  round,
  editable,
  inactive = [],
}: {
  items: Product[];
  round: Round;
  editable: boolean;
  inactive?: string[];
}) {
  return (
    <div
      role="region"
      aria-label="Comparação de preços por fornecedor"
      tabIndex={0}
      className="overflow-x-auto rounded-lg border border-slate-200"
    >
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Ofertas por produto e fornecedor</caption>
        <thead className="bg-slate-100 text-slate-700">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-slate-100 p-2">
              Produto e quantidade
            </th>
            {SUPPLIERS.map((s) => (
              <th
                scope="col"
                key={s.id}
                className="border-l border-slate-200 p-2"
              >
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {items.map((item) => (
            <OfferRow
              key={item.id}
              item={item}
              editable={editable}
              inactive={inactive}
              slot={round.slots[item.id]}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
