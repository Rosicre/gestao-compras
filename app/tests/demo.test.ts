import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { money, quantity } from "@/app/demo/format";
import { lowestPrice, Matrix } from "@/app/demo/matrix";
import Workspace, { Screen, navigation } from "@/app/demo/workspace";
import {
  advanceOrder,
  balance,
  selections,
  SUPPLIERS,
  authorizeOrders,
  availableItems,
  closeRound,
  decideReq,
  getReq,
  receiveOrder,
  seed,
  startRound,
  submitReq,
  visibleRequests,
  type Role,
  type Round,
} from "@/app/demo/flow";

function markup(
  page: Parameters<typeof Screen>[0]["page"],
  role: Role,
  data = seed(),
) {
  return renderToStaticMarkup(
    createElement(Screen, {
      page,
      ctx: { role, data, run: () => {} },
      go: () => {},
    }),
  );
}

it("identifica o ambiente e o perfil sem vínculos operacionais", () => {
  const html = renderToStaticMarkup(createElement(Workspace));
  expect(html).toContain("Dados fictícios");
  expect(html).toContain('lang="pt-BR"');
  expect(html).toContain('aria-current="page"');
  expect(html).toContain("Perfil simulado");
  expect(html).not.toContain("/api/");
});

it.each(["manager", "buyer", "requester"] as const)(
  "renderiza as telas do perfil %s",
  (role) => {
    for (const page of navigation(role))
      expect(markup(page, role)).toContain("<");
    expect(navigation(role).includes("Autorização comercial")).toBe(
      role === "manager",
    );
    expect(markup("Cotações", role).includes("Encerrar rodada")).toBe(
      role === "buyer",
    );
  },
);
it("limita a visualização do solicitante ao setor", () => {
  expect(visibleRequests(seed(), "requester").map((r) => r.n)).toEqual([
    128, 125, 122,
  ]);
  expect(navigation("requester")).toEqual([
    "Visão geral",
    "Solicitações",
    "Produtos",
  ]);
  expect(markup("Solicitações", "requester")).not.toContain("Paulo Lima");
});
it("recusa item inexistente e quantidade inválida", () => {
  for (const line of [
    { id: "ausente", qty: 1 },
    { id: "P01", qty: 0 },
    { id: "P01", qty: -1 },
    { id: "P01", qty: Infinity },
  ]) {
    expect(() => submitReq(seed(), "requester", [line])).toThrow(
      /Produto ativo/,
    );
  }
});
it.each(["Rejeitada", "Devolvida para correção"])(
  "reenvia após %s preservando identificador, histórico e unidade",
  (status) => {
    const d = seed();
    const r = submitReq(d, "requester", [{ id: "P01", qty: 1.25 }]);
    expect(r.status).toBe("Aguardando aprovação");
    expect(r.items[0].unit).toBe("kg");
    expect(() => decideReq(d, "manager", r.n, status)).toThrow(/justificativa/);
    decideReq(d, "manager", r.n, status, "Rever");
    const updated = submitReq(d, "requester", [{ id: "P01", qty: 2 }], r.n);
    expect(updated.n).toBe(129);
    expect(updated.history[2].text).toContain("1,25 kg");
    expect(updated.history[1].actor).toBe("Gerência");
  },
);
it("preserva autoria original ao corrigir no mesmo setor", () => {
  const d = seed();
  const row = submitReq(d, "requester", [{ id: "P03", qty: 3 }], 122);
  expect(row.person).toBe("Carlos Souza");
  expect(row.history.at(-1)?.actor).toContain("Mariana");
});
function offer(selected: string): Round["slots"][string] {
  return {
    offers: [
      { supplier: "F01", price: 3 },
      { supplier: "F02", price: 4 },
    ],
    selected,
    result: "valid",
  };
}
it("permite cotação parcial e nova rodada sem duplicação", () => {
  const d = seed();
  const q = startRound(d, "buyer", 126, ["P08"]);
  expect(availableItems(d, 126).map((i) => i.id)).toEqual(["P09"]);
  expect(() => closeRound(d, "buyer", q.n, { P08: offer("F03") }, "")).toThrow(
    /fornecedor/,
  );
  closeRound(
    d,
    "buyer",
    q.n,
    { P08: { offers: [], selected: "", result: "none" } },
    "",
  );
  expect(startRound(d, "buyer", 126, ["P08"]).n).toBe(q.n + 1);
});
it("separa aprovação, autorização parcial, pedidos por fornecedor e entrega", () => {
  const d = seed();
  expect(() => startRound(d, "buyer", 128, ["P02"])).toThrow(/aprovada/);
  decideReq(d, "manager", 128, "Aprovada");
  const q = startRound(d, "buyer", 128, ["P02", "P03", "P04"]);
  closeRound(
    d,
    "buyer",
    q.n,
    { P02: offer("F02"), P03: offer("F01"), P04: offer("F01") },
    "Frete incluso",
  );
  expect(d.orders).toHaveLength(1);
  expect(markup("Autorização comercial", "manager", d)).toContain(
    "Frete incluso",
  );
  expect(() => authorizeOrders(d, "buyer", 128, ["P02"])).toThrow();
  const orders = authorizeOrders(d, "manager", 128, ["P02", "P03"]);
  expect(orders.map((o) => o.supplier)).toEqual(["F02", "F01"]);
  expect(orders[0].items[0].condition).toBe("Frete incluso");
  expect(getReq(d, 128).status).toBe("Em cotação");
  authorizeOrders(d, "manager", 128, ["P04"]);
  expect(getReq(d, 128).status).toBe("Atendida");
  expect(orders[0].state).toBe("waiting");
  advanceOrder(d, "buyer", orders[0].n, "send", "Envio 1");
  advanceOrder(d, "buyer", orders[0].n, "confirm", "Aceite 1");
  expect(orders[0].state).toBe("confirmed");
});
it("exibe estado vazio, divergência classificada e saldo até a entrega total", () => {
  const d = seed();
  expect(markup("Divergências", "buyer", d)).toContain("Nenhum registro");
  const record = (received: number, accepted: number, category = "") =>
    receiveOrder(
      d,
      "buyer",
      39,
      [{ id: "P10", received, accepted, category, reason: "Embalagem" }],
      "NF 2",
    );
  expect(() => record(9, 9)).toThrow(/saldo/);
  expect(() => record(1, 0)).toThrow(/divergência/);
  record(2, 1.1, "Avaria");
  expect(markup("Divergências", "manager", d)).toContain("Avaria");
  expect(markup("Recebimentos", "buyer", d)).toContain("Saldo 5,9");
  record(5.9, 5.9);
  expect(d.orders[0].state).toBe("received");
  expect(d.orders[0].receipts).toHaveLength(3);
});

it("formata quantidades sem truncar frações e exibe reais", () => {
  expect(quantity(12.5)).toBe("12,5");
  expect(quantity(7.5000123)).toBe("7,5000123");
  expect(money(1250.9).replace(/\s/g, " ")).toBe("R$ 1.250,90");
});
it("exibe tabela compacta, unidade e remoção identificadas", () => {
  const html = markup("Solicitações", "requester");
  expect(html).toContain("Itens da solicitação");
  expect(html).toContain('aria-label="Quantidade de Arroz agulhinha em kg"');
  expect(html).toContain('aria-label="Remover Arroz agulhinha"');
  expect(html).toContain('step="any"');
});
it("descarta preços inválidos e ausência de ofertas na comparação", () => {
  expect(lowestPrice([])).toBeUndefined();
  expect(lowestPrice([NaN, 0, -1, Infinity])).toBeUndefined();
  expect(lowestPrice([3.47, 0, NaN, 2.1, Infinity])).toBe(2.1);
});
it("identifica todos os empates, distingue a opção mais cara e não escolhe pelos demais itens", () => {
  const d = seed();
  const q = startRound(d, "buyer", 126, ["P08", "P09"]);
  closeRound(
    d,
    "buyer",
    q.n,
    {
      P08: {
        offers: [
          { supplier: "F01", price: 2 },
          { supplier: "F02", price: 2 },
          { supplier: "F03", price: 3 },
        ],
        result: "valid",
        selected: "F03",
      },
      P09: { offers: [], result: "none", selected: "" },
    },
    "",
  );
  const html = renderToStaticMarkup(
    createElement(Matrix, {
      items: getReq(d, 126).items,
      round: q,
      editable: false,
    }),
  );
  expect(html.match(/Menor preço/g)).toHaveLength(2);
  expect(html.match(/Selecionado/g)).toHaveLength(1);
  expect(html.match(/Sem oferta/g)).toHaveLength(SUPPLIERS.length);
  expect(html).toContain("Sem seleção");
  expect(html.replace(/\s/g, " ")).toContain("Total R$ 180,00");
  expect(selections(d, 126).P08.supplier).toBe("F03");
  expect(availableItems(d, 126).map((i) => i.id)).toEqual(["P09"]);
});
it("permite deixar o melhor preço sem seleção para outra rodada", () => {
  const d = seed();
  const q = startRound(d, "buyer", 126, ["P08"]);
  expect(markup("Cotações", "buyer", d)).not.toContain('checked=""');
  closeRound(d, "buyer", q.n, { P08: offer("") }, "");
  expect(selections(d, 126)).toEqual({});
  expect(() => authorizeOrders(d, "manager", 126, ["P08"])).toThrow();
  expect(startRound(d, "buyer", 126, ["P08"]).n).toBe(q.n + 1);
});
it("reproduz o percurso dirigido com cinco produtos, pedidos separados e cinco eventos", () => {
  const d = seed();
  const r = submitReq(d, "requester", [
    { id: "P03", qty: 12.5 },
    { id: "P01", qty: 8 },
    { id: "P02", qty: 1 },
    { id: "P05", qty: 7.5 },
    { id: "P07", qty: 4 },
  ]);
  expect(r.n).toBe(129);
  decideReq(d, "manager", r.n, "Aprovada");
  const q = startRound(d, "buyer", r.n, ["P03", "P01"]);
  expect(q.n).toBe(17);
  closeRound(
    d,
    "buyer",
    q.n,
    {
      P03: {
        offers: [{ supplier: "F01", price: 5.9 }],
        selected: "F01",
        result: "valid",
      },
      P01: {
        offers: [{ supplier: "F02", price: 6 }],
        selected: "F02",
        result: "valid",
      },
    },
    "Entrega fictícia",
  );
  expect(markup("Cotações", "manager", d)).toContain("12,5 kg");
  const orders = authorizeOrders(d, "manager", r.n, ["P03", "P01"]);
  expect(orders.map((o) => o.items[0].price * o.items[0].qty)).toEqual([
    73.75, 48,
  ]);
  expect(r.status).toBe("Em cotação");
  expect(availableItems(d, r.n)).toHaveLength(3);
  const tomato = orders[0];
  expect(tomato.n).toBe(40);
  expect(() => advanceOrder(d, "buyer", 40, "send", " ")).toThrow();
  advanceOrder(d, "buyer", 40, "send", "Envio");
  advanceOrder(d, "buyer", 40, "confirm", "Confirmação");
  const receive = (received: number, accepted: number, category: string) =>
    receiveOrder(
      d,
      "buyer",
      40,
      [
        {
          id: "P03",
          received,
          accepted,
          category,
          reason: "Embalagem danificada",
        },
      ],
      "Exemplo",
    );
  expect(() => receive(12.5, 5, "")).toThrow(/divergência/);
  receive(12.5, 5, "Avaria");
  expect(tomato.state).toBe("partial");
  expect(balance(tomato.items[0])).toBe(7.5);
  expect(markup("Recebimentos", "buyer", d)).toContain("Saldo 7,5 kg");
  receive(7.5, 7.5, "");
  expect(balance(tomato.items[0])).toBe(0);
  expect(tomato.state).toBe("received");
  expect(tomato.history).toHaveLength(5);
  const html = markup("Divergências", "manager", d);
  for (const text of [
    "Divergência de 7,5 kg",
    "Avaria",
    "PC-2026-00040",
    "Recebido",
    "Histórico (5)",
    "Divergência registrada no histórico",
  ])
    expect(html).toContain(text);
});
it("distingue unidades no mesmo pedido e sinaliza entrega integral direta", () => {
  const d = seed();
  const q = startRound(d, "buyer", 126, ["P08", "P09"]);
  closeRound(d, "buyer", q.n, { P08: offer("F01"), P09: offer("F01") }, "");
  const [order] = authorizeOrders(d, "manager", 126, ["P08", "P09"]);
  expect(getReq(d, 126).status).toBe("Atendida");
  expect(order.state).toBe("waiting");
  advanceOrder(d, "buyer", order.n, "send", "Envio");
  advanceOrder(d, "buyer", order.n, "confirm", "Confirmação");
  receiveOrder(
    d,
    "buyer",
    order.n,
    order.items.map((i) => ({
      id: i.id,
      received: i.qty,
      accepted: i.qty,
      category: "",
      reason: "",
    })),
    "Integral",
  );
  const html = markup("Pedidos", "buyer", d);
  expect(html).toContain("60 de 60 un");
  expect(html).toContain("12 de 12 L");
  expect(html).toContain("Recebimento parcial · Não se aplica");
});
