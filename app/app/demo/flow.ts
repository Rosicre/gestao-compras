import {
  restaurant,
  reserved,
  providers,
  sum,
  suggested,
  type Group,
  type Provider,
} from "./ledger";
import { quantity } from "./format";
// Simulação em memória adaptada do fluxo integrado v0.2.
export type Role = keyof typeof who;
export type Tracked = {
  history: { actor: string; text: string; time: string }[];
};
type Line = { id: string; qty: number; note?: string; urgent?: boolean };
export type RequestRow = Tracked & {
  readonly n: number;
  restaurant: string;
  sector: string;
  person: string;
  status: string;
  date: string;
  items: ReturnType<typeof item>[];
};
type Offer = { id?: string; supplier: string; price: number };
export type Round = Tracked & {
  n: number;
  request: number;
  open: boolean;
  products: string[];
  condition: string;
  slots: Record<
    string,
    { offers: Offer[]; selected: string; result: "valid" | "none" }
  >;
};
type Entry = {
  id: string;
  received: number;
  accepted: number;
  category: string;
  reason: string;
};
export type Order = Tracked & {
  n: number;
  request: number;
  supplier: string;
  state: keyof typeof statusOrder;
  items: (ReturnType<typeof item> & {
    price: number;
    accepted: number;
    round: number;
    condition: string;
  })[];
  receipts: {
    time: string;
    actor: string;
    evidence: string;
    items: (Entry & { divergent: number })[];
  }[];
};
export type Demo = {
  groups: Group[];
  providers: Provider[];
  nextLine: number;
  req: RequestRow[];
  rounds: Round[];
  orders: Order[];
  nextReq: number;
  nextRound: number;
  nextOrder: number;
};
export const CATALOG = [
  { id: "P01", name: "Arroz agulhinha", unit: "kg" },
  { id: "P02", name: "Filé de frango", unit: "kg" },
  { id: "P03", name: "Tomate", unit: "kg" },
  { id: "P04", name: "Cebola", unit: "kg" },
  { id: "P05", name: "Óleo de soja", unit: "L" },
  { id: "P06", name: "Detergente neutro", unit: "L" },
  { id: "P07", name: "Papel toalha", unit: "un" },
  { id: "P08", name: "Água mineral", unit: "un" },
  { id: "P09", name: "Suco de laranja", unit: "L" },
  { id: "P10", name: "Farinha de trigo", unit: "kg" },
  { id: "P11", name: "Queijo muçarela", unit: "kg" },
].map((p) => ({
  ...p,
  category: ["P06", "P07"].includes(p.id)
    ? "Higiene"
    : ["P08", "P09"].includes(p.id)
      ? "Bebidas"
      : "Alimentos",
  status: "active",
}));
export const SUPPLIERS = [
  { id: "F01", name: "Distribuidora Aurora", channel: "E-mail (simulado)" },
  { id: "F02", name: "Alimentos Vale Verde", channel: "Telefone (simulado)" },
  { id: "F03", name: "Atacado Central", channel: "E-mail (simulado)" },
];
export const STATUS = [
  "Aguardando aprovação",
  "Aprovada",
  "Devolvida para correção",
  "Rejeitada",
  "Em cotação",
  "Atendida",
  "Cancelada",
];
export const who = {
  requester: "Mariana Alves · Cozinha",
  manager: "Gerência",
  buyer: "Equipe de Compras",
};
export const statusOrder = {
  waiting: "Autorizado — aguardando envio",
  sent: "Enviado — aguardando confirmação",
  confirmed: "Confirmado",
  partial: "Recebimento parcial",
  received: "Recebido",
};
export const requestCode = (n: number) =>
  "SC-2026-" + String(n).padStart(6, "0");
export const orderCode = (n: number) => "PC-2026-" + String(n).padStart(5, "0");
export const roundCode = (n: number) => "CT-2026-" + String(n).padStart(4, "0");
export const timestamp = () =>
  new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
const item = (id: string, qty: number, note = "", urgent = false) => {
  const p = CATALOG.find((x) => x.id === id && x.status === "active");
  if (!p || !Number.isFinite(Number(qty)) || Number(qty) <= 0)
    throw Error("Produto ativo e quantidade positiva são obrigatórios.");
  return { ...p, line: "", urgent, qty: Number(qty), note: String(note) };
};
export const log = (
  target: Tracked,
  role: string,
  text: string,
  time = timestamp(),
) => target.history.push({ actor: who[role as Role] || role, text, time });
export function seed() {
  const data: Demo = {
    groups: [],
    providers: providers(SUPPLIERS),
    nextLine: 1,
    req: [],
    rounds: [],
    orders: [],
    nextReq: 129,
    nextRound: 17,
    nextOrder: 40,
  };
  const rows: [number, string, string, string, [string, number][], string][] = [
    [
      128,
      "Cozinha",
      "Mariana Alves",
      "Aguardando aprovação",
      [
        ["P02", 25],
        ["P03", 12],
        ["P04", 5],
      ],
      "24/12/2026 08:15",
    ],
    [
      127,
      "Produção",
      "Lucas Ribeiro",
      "Aguardando aprovação",
      [
        ["P10", 20],
        ["P11", 8],
      ],
      "23/12/2026 15:40",
    ],
    [
      126,
      "Bar",
      "Paulo Lima",
      "Aprovada",
      [
        ["P08", 60],
        ["P09", 12],
      ],
      "23/12/2026 14:12",
    ],
    [
      125,
      "Cozinha",
      "Mariana Alves",
      "Devolvida para correção",
      [
        ["P01", 15],
        ["P05", 3],
      ],
      "23/12/2026 10:30",
    ],
    [
      124,
      "Limpeza",
      "Ana Costa",
      "Em cotação",
      [
        ["P06", 10],
        ["P07", 24],
      ],
      "22/12/2026 09:05",
    ],
    [
      123,
      "Produção",
      "Lucas Ribeiro",
      "Atendida",
      [["P10", 15]],
      "21/12/2026 11:10",
    ],
    [
      122,
      "Cozinha",
      "Carlos Souza",
      "Rejeitada",
      [["P03", 20]],
      "21/12/2026 09:30",
    ],
    [
      121,
      "Buffet",
      "Leila Costa",
      "Aprovada",
      [
        ["P03", 6],
        ["P01", 2],
      ],
      "20/12/2026 12:00",
    ],
    [120, "Salão", "João Reis", "Aprovada", [["P03", 4]], "20/12/2026 11:00"],
    [
      119,
      "Eventos",
      "Lia Ramos",
      "Aprovada",
      [["P03", 2.5]],
      "20/12/2026 10:00",
    ],
    [
      118,
      "Produção",
      "Lucas Ribeiro",
      "Aprovada",
      [["P03", 1]],
      "20/12/2026 09:00",
    ],
  ];
  for (const [n, sector, person, status, items, date] of rows) {
    const r: RequestRow = {
      n,
      restaurant,
      sector,
      person,
      status,
      date,
      items: items.map((x) => ({
        ...item(...x),
        line: "N" + data.nextLine++,
        urgent: n === 118,
      })),
      history: [],
    };
    log(r, person, "Solicitação enviada", date);
    if (status !== "Aguardando aprovação")
      log(
        r,
        "manager",
        status +
          (n === 125
            ? " — Conferir saldo em estoque."
            : n === 122
              ? " — Quantidade não justificada."
              : ""),
        date,
      );
    data.req.push(r);
  }
  const q: Round = {
    n: 16,
    request: 123,
    open: false,
    products: ["P10"],
    slots: {
      P10: {
        offers: [{ id: "CT-16-P10-F02", supplier: "F02", price: 5.2 }],
        selected: "F02",
        result: "valid",
      },
    },
    condition: "Entrega em 2 dias úteis (exemplo)",
    history: [],
  };
  log(
    q,
    "buyer",
    "Rodada encerrada; fornecedor selecionado",
    "21/12/2026 14:30",
  );
  data.rounds.push(q);
  const q2 = {
    n: 15,
    request: 124,
    open: true,
    products: ["P06", "P07"],
    slots: {},
    condition: "",
    history: [],
  };
  log(q2, "buyer", "Rodada iniciada", "22/12/2026 10:00");
  data.rounds.push(q2);
  const o: Order = {
    n: 39,
    request: 123,
    supplier: "F02",
    state: "partial",
    items: [
      {
        ...data.req.find((r) => r.n === 123)!.items[0],
        price: 5.2,
        round: 16,
        accepted: 8,
        condition: "Entrega em 2 dias úteis (exemplo)",
      },
    ],
    history: [],
    receipts: [
      {
        time: "23/12/2026 15:00",
        actor: who.buyer,
        evidence: "NF fictícia 39",
        items: [
          {
            id: "P10",
            received: 8,
            accepted: 8,
            divergent: 0,
            category: "",
            reason: "",
          },
        ],
      },
    ],
  };
  log(o, "manager", "Pedido autorizado", "21/12/2026 15:00");
  log(o, "buyer", "Envio registrado", "21/12/2026 15:30");
  log(o, "buyer", "Aceite do fornecedor registrado", "22/12/2026 08:10");
  log(o, "buyer", "Recebimento parcial registrado", "23/12/2026 15:00");
  data.orders.push(o);
  return data;
}
export function requireRole(role: Role, expected: Role) {
  if (role !== expected)
    throw Error("Selecione o perfil demonstrativo apropriado.");
}
export function getReq(d: Demo, n: number) {
  const r = d.req.find((x) => x.n === n);
  if (!r) throw Error("Solicitação inexistente.");
  return r;
}
export function getRound(d: Demo, n: number) {
  const q = d.rounds.find((x) => x.n === n);
  if (!q) throw Error("Cotação inexistente.");
  return q;
}
export function getOrder(d: Demo, n: number) {
  const o = d.orders.find((x) => x.n === n);
  if (!o) throw Error("Pedido inexistente.");
  return o;
}
export function visibleRequests(d: Demo, role: Role) {
  return role === "requester"
    ? d.req.filter((r) => r.sector === "Cozinha")
    : d.req;
}
export function submitReq(
  d: Demo,
  role: Role,
  items: Line[],
  n: number | null = null,
) {
  requireRole(role, "requester");
  if (!items.length) throw Error("Inclua pelo menos um produto.");
  if (new Set(items.map((i) => i.id)).size !== items.length)
    throw Error("Use uma única linha por produto nesta demonstração.");
  const values = items.map((i) => item(i.id, i.qty, i.note, i.urgent));
  if (n !== null) {
    const r = getReq(d, n);
    if (
      r.sector !== "Cozinha" ||
      !["Devolvida para correção", "Rejeitada"].includes(r.status)
    )
      throw Error("A solicitação não está disponível para correção.");
    log(
      r,
      role,
      "Antes da correção: " +
        r.items
          .map(
            (i) =>
              i.line +
              " " +
              i.name +
              (i.urgent ? " urgente " : " ") +
              quantity(i.qty) +
              " " +
              i.unit +
              " " +
              i.note,
          )
          .join(", "),
    );
    r.items = values.map((i) => ({
      ...i,
      line: r.items.find((old) => old.id === i.id)?.line ?? "N" + d.nextLine++,
    }));
    r.status = "Aguardando aprovação";
    r.date = timestamp();
    log(r, role, "Correção e reenvio para nova avaliação");
    return r;
  }
  const r: RequestRow = {
    n: d.nextReq++,
    sector: "Cozinha",
    person: "Mariana Alves",
    status: "Aguardando aprovação",
    restaurant,
    items: values.map((i) => ({ ...i, line: "N" + d.nextLine++ })),
    date: timestamp(),
    history: [],
  };
  log(r, role, "Solicitação enviada");
  d.req.unshift(r);
  return r;
}
export function decideReq(
  d: Demo,
  role: Role,
  n: number,
  next: string,
  reason = "",
) {
  reason = String(reason).trim();
  const r = getReq(d, n);
  if (next === "Cancelada") {
    requireRole(role, "requester");
    if (
      r.sector !== "Cozinha" ||
      d.rounds.some((q) => q.request === n) ||
      ![
        "Aguardando aprovação",
        "Aprovada",
        "Rejeitada",
        "Devolvida para correção",
      ].includes(r.status)
    )
      throw Error("Cancelamento indisponível.");
  } else {
    requireRole(role, "manager");
    if (
      r.status !== "Aguardando aprovação" &&
      !(
        r.status === "Aprovada" &&
        next === "Devolvida para correção" &&
        !d.rounds.some((q) => q.request === n)
      )
    )
      throw Error("Decisão incompatível com o estado.");
    if (!["Aprovada", "Devolvida para correção", "Rejeitada"].includes(next))
      throw Error("Decisão inválida.");
  }
  if (next !== "Aprovada" && !reason) throw Error("Informe a justificativa.");
  r.status = next;
  log(r, role, next + (reason ? " — " + reason : ""));
}
export function alreadyOrdered(d: Demo, n: number, id: string) {
  const item = getReq(d, n).items.find((i) => i.id === id);
  return (
    !!item &&
    d.orders.some(
      (o) =>
        o.request === n &&
        o.items.some((i) => i.line === item.line && i.qty === item.qty),
    )
  );
}
export function selections(d: Demo, n: number) {
  const map: Record<string, Offer & { round: number; condition: string }> = {};
  for (const q of d.rounds.filter((q) => q.request === n && !q.open)) {
    for (const id of q.products) {
      const s = q.slots[id];
      if (s && s.selected) {
        const offer = s.offers.find((f) => f.supplier === s.selected);
        if (offer && !alreadyOrdered(d, n, id))
          map[id] = { ...offer, round: q.n, condition: q.condition };
      }
    }
  }
  return map;
}
// Só a ausência explícita de escolha permite recotar no fluxo individual.
export function individualCommitment(d: Demo, n: number, id: string) {
  return d.rounds.some((q) => {
    if (q.request !== n || !q.products.includes(id)) return false;
    const slot = q.slots[id];
    return (
      q.open ||
      !slot ||
      !["none", "valid"].includes(slot.result) ||
      slot.selected !== ""
    );
  });
}
export function availableItems(d: Demo, n: number) {
  const r = getReq(d, n);
  return r.items.filter(
    (i) =>
      !reserved(d, i.line).length &&
      !d.orders.some((o) => o.items.some((x) => x.line === i.line)) &&
      !individualCommitment(d, n, i.id),
  );
}
export function startRound(d: Demo, role: Role, n: number, ids: string[]) {
  requireRole(role, "buyer");
  const r = getReq(d, n);
  if (!["Aprovada", "Em cotação"].includes(r.status))
    throw Error("A solicitação precisa estar aprovada.");
  const available = availableItems(d, n).map((i) => i.id);
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some((i) => !available.includes(i))
  )
    throw Error("Seleção de itens inválida.");
  const q: Round = {
    n: d.nextRound++,
    request: n,
    open: true,
    products: [...ids],
    slots: {},
    condition: "",
    history: [],
  };
  d.rounds.push(q);
  r.status = "Em cotação";
  log(q, role, "Rodada iniciada");
  log(r, role, roundCode(q.n) + " iniciada");
  return q;
}
export function closeRound(
  d: Demo,
  role: Role,
  n: number,
  slots: Round["slots"],
  condition: string,
) {
  requireRole(role, "buyer");
  const q = getRound(d, n);
  if (!q.open) throw Error("Esta rodada já foi encerrada.");
  for (const id of q.products) {
    const s = slots[id];
    if (
      !s ||
      typeof s.selected !== "string" ||
      !Array.isArray(s.offers) ||
      !["valid", "none"].includes(s.result)
    )
      throw Error("Registre o resultado de todos os itens.");
    if (
      s.offers.some(
        (f) =>
          !SUPPLIERS.find((x) => x.id === f.supplier) ||
          !Number.isFinite(f.price) ||
          f.price <= 0,
      ) ||
      new Set(s.offers.map((f) => f.supplier)).size !== s.offers.length
    )
      throw Error("Oferta inválida.");
    if (
      (s.result === "valid") !== Boolean(s.offers.length) ||
      (s.selected && !s.offers.some((o) => o.supplier === s.selected))
    )
      throw Error("Resultado ou fornecedor selecionado inválido.");
  }
  for (const id of q.products) {
    for (const offer of slots[id].offers) checkSupplier(d, offer.supplier, id);
  }
  q.slots = Object.fromEntries(
    q.products.map((id) => [
      id,
      {
        ...slots[id],
        offers: slots[id].offers.map((o) => ({
          ...o,
          id: "CT-" + n + "-" + id + "-" + o.supplier,
        })),
      },
    ]),
  );
  q.condition = String(condition);
  q.open = false;
  log(q, role, "Rodada encerrada; resultados registrados por item");
  for (const id of q.products)
    if (!q.slots[id].selected)
      log(
        q,
        role,
        id + " · Encerramento sem escolha, liberado para nova cotação",
      );
  log(
    getReq(d, q.request),
    role,
    roundCode(n) + " encerrada; nenhum pedido criado automaticamente",
  );
}
function checkSupplier(d: Demo, supplier: string, id: string) {
  const p = d.providers.find((p) => p.id === supplier);
  if (!p || !suggested(p, id, CATALOG.find((i) => i.id === id)!.category))
    throw Error(
      "Fornecedor sem elegibilidade atual. Revisão comercial pendente.",
    );
}
export function authorizeOrders(d: Demo, role: Role, n: number, ids: string[]) {
  requireRole(role, "manager");
  const r = getReq(d, n);
  if (!["Aprovada", "Em cotação"].includes(r.status))
    throw Error("Solicitação indisponível.");
  const selected = selections(d, n);
  if (
    !ids.length ||
    new Set(ids).size !== ids.length ||
    ids.some((id) => !selected[id])
  )
    throw Error("Selecione itens com fornecedores definidos.");
  const groups: Record<string, Order["items"]> = {};
  for (const id of ids) {
    const s = selected[id];
    checkSupplier(d, s.supplier, id);
    if (reserved(d, r.items.find((i) => i.id === id)!.line).length)
      throw Error("Item já comprometido.");
    (groups[s.supplier] ??= []).push({
      ...r.items.find((i) => i.id === id)!,
      price: s.price,
      round: s.round,
      condition: s.condition,
      accepted: 0,
    });
  }
  const orders = [];
  for (const [supplier, items] of Object.entries(groups)) {
    const o: Order = {
      n: d.nextOrder++,
      request: n,
      supplier,
      state: "waiting",
      items,
      history: [],
      receipts: [],
    };
    log(o, role, "Compra autorizada e pedido formalizado");
    d.orders.push(o);
    orders.push(o);
    log(r, role, orderCode(o.n) + " autorizado e formalizado");
  }
  if (r.items.every((i) => alreadyOrdered(d, n, i.id))) {
    r.status = "Atendida";
    log(
      r,
      role,
      "Atendida — todos os itens foram formalizados, não necessariamente recebidos",
    );
  }
  return orders;
}
export function advanceOrder(
  d: Demo,
  role: Role,
  n: number,
  action: "send" | "confirm",
  evidence: string,
) {
  requireRole(role, "buyer");
  const o = getOrder(d, n);
  if (!String(evidence).trim())
    throw Error("Registre uma referência de evidência fictícia.");
  if (action === "send" && o.state === "waiting") {
    o.state = "sent";
    log(o, role, "Envio ao fornecedor registrado (simulado): " + evidence);
  } else if (action === "confirm" && o.state === "sent") {
    o.state = "confirmed";
    log(o, role, "Confirmação do fornecedor (simulada): " + evidence);
  } else throw Error("Transição indisponível.");
}
export const balance = (i: Order["items"][number]) => sum([i.qty, -i.accepted]);

export function receiveOrder(
  d: Demo,
  role: Role,
  n: number,
  entries: Entry[],
  evidence: string,
) {
  requireRole(role, "buyer");
  const o = getOrder(d, n);
  if (!["confirmed", "partial"].includes(o.state))
    throw Error("Pedido não está disponível para recebimento.");
  if (!String(evidence).trim())
    throw Error("Informe a referência fictícia da entrega.");
  if (
    !Array.isArray(entries) ||
    !entries.length ||
    new Set(entries.map((e) => e.id)).size !== entries.length
  )
    throw Error("Informe quantidades para cada produto.");
  const validated = entries.map((e) => {
    const i = o.items.find((i) => i.id === e.id);
    if (!i) throw Error("Produto não encontrado no pedido.");
    const { received, accepted } = e;
    if (!Number.isFinite(accepted) || accepted < 0)
      throw Error(
        `Informe a quantidade aceita de ${i.name} com um valor válido e não negativo. Digite 0 se nada foi aceito.`,
      );
    if (!Number.isFinite(received) || received < 0)
      throw Error(
        `Informe a quantidade recebida de ${i.name} com um valor válido e não negativo.`,
      );
    if (accepted > received)
      throw Error(
        `A quantidade aceita de ${i.name} não pode superar a recebida.`,
      );
    const pending = balance(i);
    if (accepted > pending)
      throw Error(
        `A quantidade aceita de ${i.name} não pode superar o saldo pendente de ${quantity(pending)} ${i.unit}.`,
      );
    const divergent = sum([received, -accepted]);
    if (
      divergent > 0 &&
      (![
        "Quantidade divergente",
        "Produto incorreto",
        "Avaria",
        "Entrega incompleta",
      ].includes(e.category) ||
        !String(e.reason || "").trim())
    )
      throw Error(
        `Classifique a divergência de ${i.name} e informe o motivo da recusa.`,
      );
    // Tanto o acumulado quanto o próximo saldo precisam caber no modelo
    // sem perda de precisão antes de alterar qualquer produto do pedido.
    const accumulated = sum([i.accepted, accepted]);
    sum([i.qty, -accumulated]);
    return {
      item: i,
      accumulated,
      entry: {
        id: e.id,
        received,
        accepted,
        divergent,
        category: divergent > 0 ? e.category : "",
        reason: String(e.reason || ""),
      },
    };
  });
  if (!validated.some(({ entry }) => entry.received > 0))
    throw Error("Informe ao menos uma quantidade recebida.");
  for (const { item, accumulated } of validated) item.accepted = accumulated;
  o.receipts.push({
    time: timestamp(),
    actor: who[role],
    evidence,
    items: validated.map(({ entry }) => entry),
  });
  o.state = o.items.every((i) => i.accepted === i.qty)
    ? "received"
    : o.items.some((i) => i.accepted > 0)
      ? "partial"
      : "confirmed";
  log(
    o,
    role,
    "Recebimento registrado: " + evidence + " — " + statusOrder[o.state],
  );
}
