import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  advanceOrder,
  authorizeOrders,
  balance,
  closeRound,
  getReq,
  receiveOrder,
  seed,
  startRound,
} from "@/app/demo/flow";
import {
  consolidate,
  deactivate,
  include,
  report,
} from "@/app/demo/consolidation";
import { Needs } from "@/app/demo/needs";
import { Orders, receiptEntries } from "@/app/demo/orders";

const buyer = "buyer";

function delivery(request = 120) {
  const data = seed();
  const ids = getReq(data, request).items.map((i) => i.id);
  const q = startRound(data, buyer, request, ids);
  const slot = {
    offers: [{ supplier: "F01", price: 5 }],
    selected: "F01",
    result: "valid" as const,
  };
  closeRound(
    data,
    buyer,
    q.n,
    Object.fromEntries(ids.map((id) => [id, slot])),
    "",
  );
  const [order] = authorizeOrders(data, "manager", request, ids);
  advanceOrder(data, buyer, order.n, "send", "Envio fictício");
  advanceOrder(data, buyer, order.n, "confirm", "Confirmação fictícia");

  const form = new FormData();
  form.set("receivedP03", "4");
  form.set("acceptedP03", "");
  form.set("categoryP03", "Avaria");
  form.set("reasonP03", "Embalagem danificada");
  form.set("evidence", "Entrega fictícia");
  const submit = () =>
    receiveOrder(
      data,
      buyer,
      order.n,
      receiptEntries(form, order.items),
      String(form.get("evidence")),
    );
  return { data, order, form, submit };
}

it("PC-2026-00040 · aceite vazio não registra recusa, mesmo com classificação e motivo", () => {
  const { data, order, form, submit } = delivery();
  expect(order.n).toBe(40);
  const before = structuredClone(data);
  const values = Object.fromEntries(form);
  expect(submit).toThrow(/Informe a quantidade aceita de Tomate.*0/);
  expect(data).toEqual(before);
  expect(Object.fromEntries(form)).toEqual(values);
  expect(balance(order.items[0])).toBe(4);
});

it("zero explícito registra recusa total e mantém o saldo pendente", () => {
  const { order, form, submit } = delivery();
  form.set("acceptedP03", "0");
  submit();
  expect(order.receipts[0].items[0]).toMatchObject({
    received: 4,
    accepted: 0,
    divergent: 4,
    category: "Avaria",
    reason: "Embalagem danificada",
  });
  expect(order.state).toBe("confirmed");
  expect(balance(order.items[0])).toBe(4);
  expect(order.history).toHaveLength(4);
});

it.each([
  ["4", "  ", /quantidade aceita/],
  ["4", "-1", /quantidade aceita/],
  ["4", "abc", /quantidade aceita/],
  ["4", "Infinity", /quantidade aceita/],
  ["4", "0x0", /quantidade aceita/],
  ["4", "1e-400", /quantidade aceita/],
  ["4", "-1e-400", /quantidade aceita/],
  ["-1", "0", /quantidade recebida/],
  ["abc", "0", /quantidade recebida/],
  ["", "0", /quantidade recebida/],
  ["2", "3", /superar a recebida/],
  ["5", "5", /saldo pendente de 4 kg/],
] as const)(
  "rejeita recebida '%s' e aceita '%s' sem alterar o pedido",
  (received, accepted, error) => {
    const { data, form, submit } = delivery();
    form.set("receivedP03", received);
    form.set("acceptedP03", accepted);
    const before = structuredClone(data);
    expect(submit).toThrow(error);
    expect(data).toEqual(before);
  },
);

it.each([
  ["categoryP03", ""],
  ["categoryP03", "Outra"],
  ["reasonP03", "   "],
])("recusa exige classificação válida e motivo (%s = '%s')", (key, value) => {
  const { data, form, submit } = delivery();
  form.set("acceptedP03", "1");
  form.set(key, value);
  const before = structuredClone(data);
  expect(submit).toThrow(/Classifique a divergência.*motivo/);
  expect(data).toEqual(before);
});

it("erro na segunda linha preserva o pedido e permite corrigir somente o campo vazio", () => {
  const { data, order, form, submit } = delivery(121);
  form.set("acceptedP03", "3");
  form.set("receivedP01", "2");
  const before = structuredClone(data);
  expect(submit).toThrow(/quantidade aceita de Arroz/);
  expect(data).toEqual(before);
  form.set("acceptedP01", "2");
  submit();
  expect(order.items.map(balance)).toEqual([3, 0]);
  expect(order.receipts).toHaveLength(1);
});

it("aceite parcial reduz o saldo em 1,5 kg e o complemento preserva a divergência", () => {
  const { data, order, form, submit } = delivery();
  form.set("acceptedP03", "1.5");
  submit();
  expect(order.state).toBe("partial");
  expect(balance(order.items[0])).toBe(2.5);
  const partial = structuredClone(order);
  form.set("acceptedP03", "3");
  expect(submit).toThrow(/saldo pendente de 2,5 kg/);
  expect(order).toEqual(partial);
  form.set("receivedP03", "2.5");
  form.set("acceptedP03", "2.5");
  form.set("categoryP03", "");
  form.set("reasonP03", "");
  form.set("evidence", "Complemento fictício");
  submit();
  expect(order.state).toBe("received");
  expect(balance(order.items[0])).toBe(0);
  expect(order.receipts).toHaveLength(2);
  expect(order.receipts[0]).toEqual(partial.receipts[0]);
  expect(order.history.slice(0, -1)).toEqual(partial.history);
  const html = renderToStaticMarkup(
    createElement(Orders, {
      ctx: { data, role: buyer, run: () => {} },
      mode: "Divergências",
    }),
  );
  expect(html).toContain(
    "Divergência de 2,5 kg · Avaria · Embalagem danificada",
  );
});

it("recebimento integral direto conclui o pedido sem divergência", () => {
  const { order, form, submit } = delivery();
  form.set("acceptedP03", "4");
  form.set("categoryP03", "");
  form.set("reasonP03", "");
  submit();
  expect(order.state).toBe("received");
  expect(balance(order.items[0])).toBe(0);
  expect(order.receipts[0].items[0].divergent).toBe(0);
});

it("fornecedor inativo mantém disponibilidade apenas histórica, sem novos registros", () => {
  const data = seed();
  const draft = [{ line: getReq(data, 120).items[0].line, qty: 4 }];
  const g = consolidate(data, buyer, draft, 0, true);
  const c = include(data, buyer, g.id, "P03", "F02", false);
  report(data, buyer, g.id, c.id, 4, "2099-01-01");
  const before = structuredClone(data);
  const render = () =>
    renderToStaticMarkup(
      createElement(Needs, {
        ctx: { data, role: buyer, run: () => {} },
      }),
    );
  expect(render()).toContain("Disponibilidade Integral");
  deactivate(data, buyer, "F02");
  const html = render();
  expect(html).toMatch(
    /Alimentos Vale Verde<\/strong> .*Fornecedor inativo.*Disponibilidade histórica/,
  );
  expect(html).toContain("4 kg · Validade informada até 2099-01-01 (UTC)");
  expect(html).not.toContain("Disponibilidade Integral");
  expect(html).not.toContain("Registrar disponibilidade");
  expect(html).not.toContain("Incluir Alimentos Vale Verde");
  expect(html).toContain("Retirar Alimentos Vale Verde");
  expect(() => report(data, buyer, g.id, c.id, 1, "2099-01-01")).toThrow();
  expect(g.participants).toEqual(before.groups[0].participants);
  expect(g.history.slice(0, -1)).toEqual(before.groups[0].history);
  expect(g.history.at(-1)?.text).toContain("Inativação");
  expect(data.orders).toEqual(before.orders);
  expect(data.rounds).toEqual(before.rounds);
});

it("consolidação inválida preserva as origens, a proposta e os históricos", () => {
  const data = seed();
  const draft = [121, 120].map((n) => ({
    line: getReq(data, n).items[0].line,
    qty: 5,
  }));
  const before = structuredClone({ data, draft });
  expect(() => consolidate(data, buyer, draft, 0, true)).toThrow(
    /quantidade disponível/,
  );
  expect({ data, draft }).toEqual(before);
  draft[1].qty = 3;
  const g = consolidate(data, buyer, draft, 0, true);
  expect(g.parcels.map((p) => p.qty)).toEqual([5, 3]);
});
