import type { Demo, RequestRow, Tracked } from "./flow";

export const restaurant = "Restaurante Horizonte";
export type Product = RequestRow["items"][number];
export type Provider = {
  id: string;
  name: string;
  active: boolean;
  enabled: boolean;
  restaurants: string[];
  categories: string[];
  products: string[];
  excluded: string[];
};
export function providers(base: { id: string; name: string }[]): Provider[] {
  const standard = {
    active: true,
    enabled: true,
    restaurants: [restaurant],
    categories: [],
    products: [],
    excluded: [],
  };
  return [
    ...base.map(({ id, name }) => ({
      ...standard,
      id,
      name,
      categories: ["Alimentos", "Higiene", "Bebidas"],
    })),
    {
      ...standard,
      id: "F04",
      name: "Horta do Sol",
      products: ["P03"],
      excluded: ["P01"],
    },
    { ...standard, id: "F05", name: "Mercado Azul", active: false },
    {
      ...standard,
      id: "F06",
      name: "Empório Sul",
      restaurants: ["Restaurante Sul"],
    },
    { ...standard, id: "F07", name: "Casa do Campo", enabled: false },
    { ...standard, id: "F08", name: "Cooperativa Serra" },
  ].map((p) => structuredClone(p));
}
export function eligibility(p: Provider, product: string, category: string) {
  if (!p.active) return "Inativo";
  if (!p.enabled) return "Sem habilitação";
  if (!p.restaurants.includes(restaurant)) return "Fora do restaurante";
  if (p.excluded.includes(product)) return "Incompatível";
  if (p.products.includes(product)) return "Produto";
  if (p.categories.includes(category)) return "Categoria";
  return "A confirmar";
}
export function suggested(p: Provider, product: string, category: string) {
  const basis = eligibility(p, product, category);
  return basis === "Produto" || basis === "Categoria";
}
export type Parcel = {
  id: string;
  line: string;
  request: number;
  sector: string;
  restaurant: string;
  item: Product;
  qty: number;
  state: "Reservada" | "Liberada" | "Formalizada" | "Indefinida";
};
export type Participation = {
  id: string;
  supplier: string;
  product: string;
  basis: string;
  name: string;
  active: boolean;
  reports: { qty: number; until: string; time: string; actor: string }[];
};
export type Group = Tracked & {
  id: string;
  parcels: Parcel[];
  participants: Participation[];
};

export const reserved = (d: Demo, line: string) =>
  d.groups.flatMap((g) =>
    g.parcels.filter((p) => p.line === line && p.state !== "Liberada"),
  );

// Alinha as casas decimais antes de somar. Recusa perda de precisão na volta ao modelo numérico.
function parts(n: number) {
  if (!Number.isFinite(n)) throw Error("Quantidade inválida.");
  const [base, exp = "0"] = String(n).split("e");
  return {
    digits: BigInt(base.replace(".", "")),
    scale: (base.split(".")[1]?.length ?? 0) - Number(exp),
  };
}
export function sum(values: number[]) {
  const terms = values.map(parts);
  const scale = Math.max(0, ...terms.map((t) => t.scale));
  const align = (t: ReturnType<typeof parts>, s: number) =>
    t.digits * BigInt("1" + "0".repeat(s - t.scale));
  const total = terms.reduce((a, t) => a + align(t, scale), BigInt(0));
  const result = Number(total + "e-" + scale);
  const back = parts(result);
  const common = Math.max(back.scale, scale);
  if (align(back, common) !== align({ digits: total, scale }, common))
    throw Error("Precisão insuficiente para esta combinação de quantidades.");
  return result;
}
