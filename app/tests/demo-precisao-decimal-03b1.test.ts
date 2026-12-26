import { expect, it } from "vitest";
import {
  advanceOrder,
  authorizeOrders,
  balance,
  closeRound,
  getOrder,
  receiveOrder,
  seed,
  startRound,
} from "@/app/demo/flow";
import { receiptEntries } from "@/app/demo/orders";

function flourOrder() {
  const data = seed();
  const order = getOrder(data, 39);
  const [item] = order.items;
  function receive(accepted: string, received = accepted) {
    const form = new FormData();
    form.set("receivedP10", received);
    form.set("acceptedP10", accepted);
    form.set("categoryP10", "Avaria");
    form.set("reasonP10", "Embalagem rasgada");
    receiveOrder(
      data,
      "buyer",
      39,
      receiptEntries(form, [item]),
      "Entrega fictícia",
    );
  }
  return { order, item, receive };
}

it.each([
  ["6.96", "0.04"],
  ["6.97", "0.03"],
  ["6.99", "0.01"],
  ["6.999", "0.001"],
])(
  "PC-2026-00039 · aceita %s kg e o complemento exato de %s kg",
  (first, last) => {
    const { order, item, receive } = flourOrder();
    expect(balance(item)).toBe(7);
    receive(first);
    expect(order.state).toBe("partial");
    expect(balance(item)).toBe(Number(last));
    receive(last);
    expect(item.accepted).toBe(15);
    expect(balance(item)).toBe(0);
    expect(order.state).toBe("received");
  },
);

it("reconcilia as 699 divisões de 7 kg em duas entregas positivas de centésimos", () => {
  for (let n = 1; n < 700; n++) {
    const { item, order, receive } = flourOrder();
    const remaining = (700 - n) / 100;
    receive(String(n / 100));
    expect(item.accepted).toBe((800 + n) / 100);
    expect(balance(item)).toBe(remaining);
    expect(order.state).toBe("partial");
    receive(String(remaining));
    expect(item.accepted).toBe(item.qty);
    expect(balance(item)).toBe(0);
    expect(order.state).toBe("received");
  }
});

it("não encerra antes do último aceite, mesmo com saldo inferior a um milésimo", () => {
  const { order, item, receive } = flourOrder();
  receive("6.9999999999999");
  expect(item.accepted).toBe(14.9999999999999);
  expect(balance(item)).toBe(1e-13);
  expect(order.state).toBe("partial");
  receive("1.00E-13");
  expect(balance(item)).toBe(0);
  expect(order.state).toBe("received");
});

it("recusa excesso real sem tolerância e mantém o histórico até a correção", () => {
  const { order, item, receive } = flourOrder();
  receive("6.95");
  const before = structuredClone(order);
  expect(() => receive("0.05000000000000001")).toThrow(/saldo pendente/);
  expect(order).toEqual(before);
  receive("0.0500");
  expect(balance(item)).toBe(0);
  expect(order.history.slice(0, -1)).toEqual(before.history);
});

it.each(["7.0000000000000001", "6.99999999999999999"])(
  "recusa a conversão de %s em 7 kg sem perda silenciosa",
  (raw) => {
    const { order, receive } = flourOrder();
    const before = structuredClone(order);
    expect(() => receive(raw)).toThrow(/quantidade aceita/);
    expect(order).toEqual(before);
  },
);

it("preserva a divergência decimal e o histórico após aceites sucessivos", () => {
  const { order, item, receive } = flourOrder();
  receive("6.99", "7");
  const partial = structuredClone(order);
  expect(partial.receipts.at(-1)?.items[0]).toMatchObject({
    divergent: 0.01,
    category: "Avaria",
    reason: "Embalagem rasgada",
  });
  receive("0.002");
  receive("0.003");
  expect(balance(item)).toBe(0.005);
  expect(order.state).toBe("partial");
  receive("0.005");
  expect(balance(item)).toBe(0);
  expect(order.state).toBe("received");
  expect(order.history.slice(0, -3)).toEqual(partial.history);
  expect(order.receipts.slice(0, -3)).toEqual(partial.receipts);
});

it("valida todos os saldos e acumulados antes de atualizar o primeiro produto", () => {
  const data = seed();
  const ids = ["P03", "P01"];
  const q = startRound(data, "buyer", 121, ids);
  const slot = {
    offers: [{ supplier: "F01", price: 5 }],
    selected: "F01",
    result: "valid" as const,
  };
  closeRound(data, "buyer", q.n, { P03: slot, P01: slot }, "");
  const [order] = authorizeOrders(data, "manager", 121, ids);
  advanceOrder(data, "buyer", order.n, "send", "Envio");
  advanceOrder(data, "buyer", order.n, "confirm", "Confirmação");
  function receive(tomato: number, rice: number) {
    const entries = [tomato, rice].map((accepted, index) => ({
      id: ids[index],
      received: accepted,
      accepted,
      category: "",
      reason: "",
    }));
    receiveOrder(data, "buyer", order.n, entries, "Entrega fictícia");
  }
  const initial = structuredClone(order);
  expect(() => receive(5.99, 1e-17)).toThrow(/Precisão insuficiente/);
  expect(order).toEqual(initial);
  receive(5.99, 1.99);
  expect(order.items.map(balance)).toEqual([0.01, 0.01]);
  const before = structuredClone(order);
  expect(() => receive(0.01, 0.011)).toThrow(/saldo pendente/);
  expect(() => receive(0.01, 1e-17)).toThrow(/Precisão insuficiente/);
  expect(order).toEqual(before);
  receive(0.01, 0.01);
  expect(order.items.map(balance)).toEqual([0, 0]);
  expect(order.state).toBe("received");
  expect(order.receipts).toHaveLength(2);
});
