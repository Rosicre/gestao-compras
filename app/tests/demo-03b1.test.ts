import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import {
  authorizeOrders,
  availableItems,
  closeRound,
  decideReq,
  getReq,
  seed,
  selections,
  startRound,
  submitReq,
  type Demo,
} from "@/app/demo/flow";
import {
  availability,
  consolidate,
  deactivate,
  include,
  origins,
  release,
  report,
  totals,
  withdraw,
} from "@/app/demo/consolidation";
import { suggested } from "@/app/demo/ledger";
import { Needs } from "@/app/demo/needs";

const buyer = "buyer";
const line = (d: Demo, n: number, index = 0) => getReq(d, n).items[index].line;
const part = (d: Demo, n: number, qty: number, index = 0) => ({
  line: line(d, n, index),
  qty,
});
const tomato = (d: Demo) => [part(d, 121, 4), part(d, 120, 3)];
const form = (d: Demo) =>
  consolidate(d, buyer, [...tomato(d), part(d, 121, 2, 1)], 0, true);
const balance = (d: Demo, n: number) =>
  origins(d).find((r) => r.line === line(d, n))!;
const render = (data: Demo) =>
  renderToStaticMarkup(
    createElement(Needs, { ctx: { data, role: buyer, run: () => {} } }),
  );

it("03B1-01 V01 · duas contribuições, confirmação e saldos por linha", () => {
  const d = seed();
  expect(render(d)).toContain("Confirmar consolidação");
  expect(() => consolidate(d, buyer, tomato(d), 0, false)).toThrow();
  expect(() => consolidate(d, "manager", tomato(d), 0, true)).toThrow();
  const g = consolidate(d, buyer, tomato(d), 0, true);
  expect(totals(g.parcels)[0].qty).toBe(7);
  expect(g.parcels.map((p) => [p.request, p.item.qty, p.qty])).toEqual([
    [121, 6, 4],
    [120, 4, 3],
  ]);
  expect(line(d, 121)).not.toBe(line(d, 120));
  expect([balance(d, 121).available, balance(d, 120).available]).toEqual([
    2, 1,
  ]);
  expect(g.history[0]).toMatchObject({
    actor: "Equipe de Compras",
    time: expect.any(String),
  });
  expect(g.history[1].text).toContain(line(d, 120));
});
it("03B1-02 V01 · três setores, frações e segunda reserva do saldo", () => {
  const d = seed();
  const g = consolidate(
    d,
    buyer,
    [part(d, 121, 0.1), part(d, 120, 0.2), part(d, 119, 0.0000123)],
    0,
    true,
  );
  expect(new Set(g.parcels.map((p) => p.sector)).size).toBe(3);
  expect(totals(g.parcels)[0].qty).toBe(0.3000123);
  consolidate(d, buyer, [part(d, 119, 2.4999877)], 1, true);
  expect(balance(d, 119)).toMatchObject({ available: 0, committed: 2.5 });
});
it("03B1-03 V02 · repetição, excesso e proposta inválida não alteram saldos", () => {
  const d = seed(),
    p = part(d, 121, 1);
  for (const qty of [0, -1, Infinity, NaN, 6.1])
    expect(() =>
      consolidate(d, buyer, [part(d, 120, 1), { ...p, qty }], 0, true),
    ).toThrow();
  expect(() => consolidate(d, buyer, [p, p], 0, true)).toThrow();
  expect(d.groups).toHaveLength(0);
  consolidate(d, buyer, [p], 0, true);
  expect(() => consolidate(d, buyer, [p], 0, true)).toThrow();
  expect(() => consolidate(d, buyer, [part(d, 121, 6)], 1, true)).toThrow();
  expect(balance(d, 121).available).toBe(5);
});
it("03B1-04 V02 · pendência, unidade, restaurante, especificação e urgência", () => {
  const d = seed();
  const attempt = (n: number) => () =>
    consolidate(d, buyer, [part(d, 121, 1), part(d, n, 1)], 0, true);
  expect(attempt(128)).toThrow();
  expect(attempt(118)).toThrow(/urgências/);
  const r = getReq(d, 120);
  r.items[0].unit = "L";
  expect(attempt(120)).toThrow(/unidade/);
  r.items[0].unit = "kg";
  r.items[0].note = "Cereja";
  expect(attempt(120)).toThrow(/Especificação/);
  r.restaurant = "Outro";
  expect(attempt(120)).toThrow(/restaurante/);
  expect(
    consolidate(d, buyer, [part(d, 118, 1)], 0, true).parcels[0].item.urgent,
  ).toBe(true);
});
it("03B1-05 V02 · liberação explícita registrada, sem duplicação ou efeito em outra origem", () => {
  const d = seed(),
    g = form(d),
    id = g.parcels[0].id;
  const act = (reason: string) => release(d, buyer, g.id, id, reason);
  expect(() => act(" ")).toThrow();
  act("Separar lote");
  expect(balance(d, 121).available).toBe(6);
  expect(balance(d, 120).available).toBe(1);
  expect(getReq(d, 121).history.at(-1)?.text).toContain("Separar lote");
  expect(() => act("Repetida")).toThrow();
});
it.each(["Formalizada", "Indefinida"] as const)(
  "03B1-06 V02 · bloqueia liberação %s",
  (state) => {
    const d = seed(),
      g = form(d),
      p = g.parcels[0];
    p.state = state;
    expect(() => release(d, buyer, g.id, p.id, "Teste")).toThrow();
    expect(balance(d, 121).available).toBe(2);
  },
);
it("03B1-07 V02 · caminhos individuais e consolidados mutuamente protegidos", () => {
  const d = seed();
  consolidate(d, buyer, tomato(d), 0, true);
  expect(availableItems(d, 121).map((i) => i.id)).toEqual(["P01"]);
  expect(() => startRound(d, buyer, 121, ["P03"])).toThrow();
  expect(() => authorizeOrders(d, "manager", 121, ["P03"])).toThrow();
  const q = startRound(d, buyer, 121, ["P01"]);
  const reserve = () => consolidate(d, buyer, [part(d, 121, 1, 1)], 1, true);
  expect(reserve).toThrow();
  closeRound(
    d,
    buyer,
    q.n,
    {
      P01: {
        offers: [{ supplier: "F02", price: 5 }],
        result: "valid",
        selected: "F02",
      },
    },
    "",
  );
  expect(reserve).toThrow();
  authorizeOrders(d, "manager", 121, ["P01"]);
  expect(reserve).toThrow();
  expect(getReq(d, 121).status).toBe("Em cotação");
});
it("03B1-08 V01 · correção preserva linha, especificação anterior e urgência", () => {
  const d = seed(),
    r = submitReq(d, "requester", [{ id: "P03", qty: 1, note: "Italiano" }]);
  const id = line(d, r.n);
  decideReq(d, "manager", r.n, "Devolvida para correção", "Rever");
  submitReq(d, "requester", [{ id: "P03", qty: 2, urgent: true }], r.n);
  expect(line(d, r.n)).toBe(id);
  expect(r.history[2].text).toContain("Italiano");
  expect(r.items[0].urgent).toBe(true);
});
it("03B1-09 V03 · sugestão e confirmação supervisionada por produto", () => {
  const d = seed(),
    g = form(d);
  expect(g.participants).toHaveLength(0);
  expect(
    d.providers
      .filter((p) => suggested(p, "P03", "Alimentos"))
      .map((p) => p.id),
  ).toEqual(["F01", "F02", "F03", "F04"]);
  for (const id of ["F05", "F06", "F07", "F04"])
    expect(() => include(d, buyer, g.id, "P01", id, true)).toThrow();
  expect(() => include(d, buyer, g.id, "P03", "F08", false)).toThrow();
  const c = include(d, buyer, g.id, "P03", "F08", true);
  expect(c.basis).toContain("confirmada");
  expect(() => include(d, buyer, g.id, "P03", "F08", true)).toThrow();
  expect(() => include(d, buyer, g.id, "P09", "F01", true)).toThrow();
});
it("03B1-10 V03 · disponibilidade parcial, integral, indisponível e expirada", () => {
  const d = seed(),
    g = form(d),
    c = include(d, buyer, g.id, "P03", "F01", false);
  const read = () => availability(c, 7, "2099-01-01");
  const inform = (qty: number, until = "2099-01-01") =>
    report(d, buyer, g.id, c.id, qty, until);
  expect(read()).toBe("Desconhecida");
  for (const qty of [-1, 8, NaN]) expect(() => inform(qty)).toThrow();
  expect(() => inform(2, "2000-01-01")).toThrow();
  expect(() => inform(2, "2099-02-30")).toThrow();
  inform(2.5);
  expect(read()).toBe("Parcial");
  inform(7);
  expect(read()).toBe("Integral");
  inform(0);
  expect(read()).toBe("Indisponível");
  expect(availability(c, 7, "2099-01-02")).toBe("Desconhecida");
  expect(c.reports).toHaveLength(3);
});
it("03B1-11 V04 · cobertura de um produto, sem preço, oferta ou escolha automática", () => {
  const d = seed(),
    g = form(d);
  const before = structuredClone(d.rounds);
  const c = include(d, buyer, g.id, "P03", "F04", false);
  include(d, buyer, g.id, "P01", "F02", false);
  report(d, buyer, g.id, c.id, 2, "2099-01-01");
  expect(
    g.participants.filter((p) => p.supplier === "F04").map((p) => p.product),
  ).toEqual(["P03"]);
  expect(d.rounds).toEqual(before);
  expect(selections(d, 121)).toEqual({});
  expect(render(d)).toContain("Disponibilidade Parcial");
  expect(render(d)).not.toContain("R$");
});
it("03B1-12 V03/V04 · retirada, reinclusão e inativação preservam composição e pedidos", () => {
  const d = seed(),
    g = form(d),
    c = include(d, buyer, g.id, "P03", "F02", false);
  const orders = structuredClone(d.orders),
    rounds = structuredClone(d.rounds);
  report(d, buyer, g.id, c.id, 1, "2099-01-01");
  expect(() => release(d, buyer, g.id, g.parcels[0].id, "Rever")).toThrow();
  withdraw(d, buyer, g.id, c.id);
  const next = include(d, buyer, g.id, "P03", "F02", false);
  expect(next.id).not.toBe(c.id);
  expect(next.reports).toHaveLength(0);
  deactivate(d, buyer, "F02");
  d.providers[1].name = "Novo nome";
  expect(c.name).toBe("Alimentos Vale Verde");
  expect(c.reports[0].qty).toBe(1);
  expect(g.history.map((h) => h.text).join(" ")).toMatch(
    /Inclusão.*Retirada.*Inclusão.*Inativação/,
  );
  expect(() => report(d, buyer, g.id, next.id, 1, "2099-01-01")).toThrow();
  expect(() => include(d, buyer, g.id, "P01", "F02", true)).toThrow();
  expect(d.orders).toEqual(orders);
  expect(d.rounds).toEqual(rounds);
});
it("03B1-13 V04 · inativo não pode ser escolhido ou autorizado após a escolha", () => {
  const d = seed(),
    q = startRound(d, buyer, 126, ["P08"]);
  const close = (supplier: string) =>
    closeRound(
      d,
      buyer,
      q.n,
      {
        P08: {
          offers: [{ supplier, price: 2 }],
          selected: supplier,
          result: "valid",
        },
      },
      "",
    );
  deactivate(d, buyer, "F01");
  expect(() => close("F01")).toThrow();
  close("F02");
  deactivate(d, buyer, "F02");
  expect(() => authorizeOrders(d, "manager", 126, ["P08"])).toThrow();
  expect(q.slots.P08.offers).toHaveLength(1);
  expect(balance(d, 126).available).toBe(0);
});

it("03B1-14 V02 · resultado individual indefinido permanece comprometido nos dois fluxos", () => {
  const d = seed(),
    q = startRound(d, buyer, 121, ["P03"]);
  q.open = false;
  expect(balance(d, 121).available).toBe(0);
  expect(() => startRound(d, buyer, 121, ["P03"])).toThrow();
  expect(() => consolidate(d, buyer, tomato(d), 0, true)).toThrow();
});
it("03B1-15 V04 · identidade por rodada, item e fornecedor com histórico independente", () => {
  const d = seed(),
    q = startRound(d, buyer, 126, ["P08", "P09"]);
  const slot = {
    offers: [{ supplier: "F01", price: 3 }],
    result: "valid" as const,
    selected: "",
  };
  closeRound(d, buyer, q.n, { P08: slot, P09: slot }, "");
  slot.offers[0].price = 9;
  expect(q.slots.P08.offers[0].id).toBe("CT-17-P08-F01");
  expect(q.slots.P09.offers[0].id).toBe("CT-17-P09-F01");
  expect(q.slots.P09.offers[0].price).toBe(3);
});
