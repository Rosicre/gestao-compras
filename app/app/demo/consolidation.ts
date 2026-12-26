import {
  CATALOG,
  getReq,
  individualCommitment,
  log,
  requestCode,
  requireRole,
  timestamp,
  who,
  type Demo,
  type Role,
} from "./flow";
import {
  eligibility,
  restaurant,
  reserved,
  sum,
  suggested,
  type Group,
  type Parcel,
  type Participation,
} from "./ledger";
import { quantity } from "./format";

export function origins(d: Demo) {
  return d.req.flatMap((r) =>
    r.items.map((item) => {
      const { line, id, qty } = item;
      const registered = CATALOG.find(
        (p) => p.id === id && p.status === "active",
      );
      const approved = ["Aprovada", "Em cotação", "Atendida"].includes(
        r.status,
      );
      const ordered = d.orders.some(
        (o) => o.request === r.n && o.items.some((i) => i.line === line),
      );
      const individual = individualCommitment(d, r.n, id);
      const committed =
        ordered || individual ? qty : sum(reserved(d, line).map((p) => p.qty));
      const available = approved ? sum([qty, -committed]) : 0;
      const blocked = !approved
        ? r.status
        : r.restaurant !== restaurant
          ? "Outro restaurante"
          : !registered || registered.unit !== item.unit
            ? "Produto ou unidade incompatível"
            : ordered
              ? "Formalizada"
              : individual
                ? "Cotação individual"
                : r.status === "Atendida"
                  ? "Atendida"
                  : !available
                    ? "Reservada"
                    : "";
      return {
        line,
        item,
        request: r.n,
        sector: r.sector,
        restaurant: r.restaurant,
        committed,
        available,
        blocked,
      };
    }),
  );
}
type Origin = ReturnType<typeof origins>[number];
export type Draft = { line: string; qty: number }[];
export function incompatible(rows: Origin[], row: Origin) {
  if (rows.some((r) => r.item.urgent !== row.item.urgent))
    return "Separe as urgências";
  if (
    rows.some(
      (r) =>
        r.item.id === row.item.id &&
        (r.item.note.trim() !== row.item.note.trim() ||
          r.item.unit !== row.item.unit),
    )
  )
    return "Especificação ou unidade diferente";
  return row.blocked;
}
export function totals(rows: { item: Origin["item"]; qty: number }[]) {
  return [...new Set(rows.map((r) => r.item.id))].map((id) => {
    const matches = rows.filter((r) => r.item.id === id);
    return { item: matches[0].item, qty: sum(matches.map((m) => m.qty)) };
  });
}
export function consolidate(
  d: Demo,
  role: Role,
  draft: Draft,
  version: number,
  confirmed: boolean,
) {
  requireRole(role, "buyer");
  if (!confirmed || !draft.length)
    throw Error("Selecione as origens e confirme a composição.");
  if (
    version !== d.groups.length ||
    new Set(draft.map((p) => p.line)).size !== draft.length
  )
    throw Error("Proposta repetida ou desatualizada.");
  const all = origins(d);
  const rows = draft.map((p) => {
    const row = all.find((r) => r.line === p.line);
    if (!row || row.blocked) throw Error(row?.blocked || "Origem inexistente.");
    if (!Number.isFinite(p.qty) || p.qty <= 0 || p.qty > row.available)
      throw Error("Confira a quantidade disponível de " + p.line + ".");
    sum([row.committed, p.qty]);
    sum([row.available, -p.qty]);
    return row;
  });
  const id = "RC-" + (version + 1);
  const parcels = rows.map((r, index): Parcel => {
    const issue = incompatible(rows, r);
    if (issue) throw Error(issue);
    const { line, request, sector, restaurant, item } = r;
    return {
      id: id + "-" + line,
      line,
      request,
      sector,
      restaurant,
      item: { ...item },
      qty: draft[index].qty,
      state: "Reservada",
    };
  });
  totals(parcels);
  const group: Group = { id, parcels, participants: [], history: [] };
  for (const p of parcels) {
    const r = getReq(d, p.request);
    r.status = "Em cotação";
    const text =
      p.id +
      " · " +
      requestCode(p.request) +
      " · " +
      p.sector +
      " · " +
      p.item.name +
      " · " +
      quantity(p.qty) +
      " " +
      p.item.unit +
      (p.item.urgent ? " · Urgente" : "");
    log(r, role, "Consolidação confirmada · " + text);
    log(group, role, "Reserva confirmada · " + text);
  }
  d.groups.push(group);
  return group;
}
export function groupById(d: Demo, id: string) {
  const group = d.groups.find((g) => g.id === id);
  if (!group) throw Error("Rodada inexistente.");
  return group;
}
export function release(
  d: Demo,
  role: Role,
  id: string,
  parcel: string,
  reason: string,
) {
  requireRole(role, "buyer");
  const g = groupById(d, id);
  const p = g.parcels.find((p) => p.id === parcel);
  if (
    !p ||
    p.state !== "Reservada" ||
    !reason.trim() ||
    individualCommitment(d, p.request, p.item.id) ||
    d.orders.some((o) => o.items.some((i) => i.line === p.line))
  )
    throw Error("Liberação requer reserva sem formalização e motivo.");
  if (g.participants.some((c) => c.product === p.item.id && c.active))
    throw Error(
      "Retire os participantes do produto antes de modificar a quantidade em formação.",
    );
  const remaining = g.parcels.filter((x) => x !== p && x.state === "Reservada");
  totals(remaining);
  const amounts = reserved(d, p.line)
    .filter((x) => x !== p)
    .map((x) => x.qty);
  sum([p.item.qty, -sum(amounts)]);
  p.state = "Liberada";
  const text =
    p.id +
    " · Liberação de " +
    quantity(p.qty) +
    " " +
    p.item.unit +
    " · " +
    reason.trim();
  log(g, role, text);
  log(getReq(d, p.request), role, text);
}
function target(g: Group, product: string) {
  const row = totals(g.parcels.filter((p) => p.state === "Reservada")).find(
    (r) => r.item.id === product,
  );
  if (!row) throw Error("Produto fora da rodada.");
  return row;
}
export function include(
  d: Demo,
  role: Role,
  id: string,
  product: string,
  supplier: string,
  confirmed: boolean,
) {
  requireRole(role, "buyer");
  const g = groupById(d, id);
  const { item } = target(g, product);
  const p = d.providers.find((p) => p.id === supplier);
  if (
    !p ||
    g.participants.some(
      (c) => c.active && c.product === product && c.supplier === supplier,
    )
  )
    throw Error("Fornecedor ausente ou repetido.");
  const basis = eligibility(p, product, item.category);
  if (
    !suggested(p, product, item.category) &&
    !(basis === "A confirmar" && confirmed)
  )
    throw Error("Confirme a compatibilidade de um fornecedor elegível.");
  const c: Participation = {
    id: id + "-" + product + "-" + supplier + "-" + (g.participants.length + 1),
    supplier,
    name: p.name,
    product,
    basis:
      basis === "A confirmar"
        ? "Compatibilidade confirmada por Compras"
        : basis,
    active: true,
    reports: [],
  };
  g.participants.push(c);
  log(
    g,
    role,
    c.id + " · Inclusão de " + c.name + " · " + item.name + " · " + c.basis,
  );
  return c;
}
function participant(g: Group, key: string) {
  const c = g.participants.find((c) => c.active && c.id === key);
  if (!c) throw Error("Participação inexistente ou retirada.");
  return c;
}
export function withdraw(d: Demo, role: Role, id: string, key: string) {
  requireRole(role, "buyer");
  const g = groupById(d, id),
    c = participant(g, key);
  c.active = false;
  log(
    g,
    role,
    c.id + " · Retirada de " + c.name + " · " + c.product + " · " + c.basis,
  );
}
export function deactivate(d: Demo, role: Role, supplier: string) {
  requireRole(role, "buyer");
  const p = d.providers.find((p) => p.id === supplier && p.active);
  if (!p) throw Error("Fornecedor ausente ou inativo.");
  p.active = false;
  for (const g of d.groups)
    if (g.participants.some((c) => c.supplier === supplier))
      log(g, role, p.name + " · Inativação simulada no catálogo");
}
export const today = () => new Date().toISOString().slice(0, 10);
export function availability(
  c: Participation | undefined,
  total: number,
  date: string,
) {
  const last = c?.reports.at(-1);
  if (!last || last.until < date) return "Desconhecida";
  return last.qty === 0
    ? "Indisponível"
    : last.qty < total
      ? "Parcial"
      : "Integral";
}
export function report(
  d: Demo,
  role: Role,
  id: string,
  key: string,
  qty: number,
  until: string,
) {
  requireRole(role, "buyer");
  const g = groupById(d, id),
    c = participant(g, key);
  const { item, qty: total } = target(g, c.product);
  const p = d.providers.find((p) => p.id === c.supplier);
  if (
    !p ||
    !(
      suggested(p, c.product, item.category) ||
      (eligibility(p, c.product, item.category) === "A confirmar" &&
        c.basis === "Compatibilidade confirmada por Compras")
    )
  )
    throw Error("Fornecedor inelegível.");
  if (!Number.isFinite(qty) || qty < 0 || qty > total)
    throw Error("Informe de zero até a quantidade consolidada.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(until) ||
    until < today() ||
    !Number.isFinite(Date.parse(until)) ||
    new Date(until).toISOString().slice(0, 10) !== until
  )
    throw Error("Validade inválida.");
  c.reports.push({ qty, until, time: timestamp(), actor: who[role] });
  log(
    g,
    role,
    c.id +
      " · " +
      c.name +
      " · " +
      item.name +
      " · " +
      quantity(qty) +
      " " +
      item.unit +
      " até " +
      until +
      " (UTC)",
  );
}
