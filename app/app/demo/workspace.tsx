"use client";
import { useState, useRef } from "react";
import {
  CATALOG,
  SUPPLIERS,
  requestCode,
  seed,
  selections,
  visibleRequests,
  who,
  type Role,
} from "./flow";
import { Badge, List, panel, type Context } from "./ui";
import { Needs } from "./needs";
import { Requests } from "./requests";
import { Choices, Quotes } from "./commercial";
import { Orders, hasIssue } from "./orders";

const pages = {
  "Visão geral": "Acompanhe o fluxo de compras do restaurante.",
  Solicitações:
    "Atendida indica que todos os itens foram formalizados em pedidos. A entrega é acompanhada em Recebimentos.",
  "Central de aprovação":
    "Avalie a necessidade. A aprovação libera a cotação e não gera pedido.",
  "Central de necessidades":
    "Compras · Formação de rodadas consolidadas. A participação não gera oferta ou escolha. Comparação, autorização e pedidos consolidados ainda indisponíveis.",
  Cotações: "Compare preços e escolha um fornecedor por item.",
  "Autorização comercial":
    "Confira as condições e autorize os itens para gerar pedidos por fornecedor.",
  Pedidos:
    "Registre envio e confirmação no perfil Compras. Acompanhe a entrega em Recebimentos.",
  Recebimentos:
    "Consulte os pedidos confirmados e registre entregas no perfil Compras.",
  Divergências:
    "Consulte parcelas recusadas. A resolução está fora da demonstração.",
  Produtos: "Catálogo fictício de produtos ativos.",
  Fornecedores: "Exemplos fictícios. Os canais não comprovam aceite ou prazo.",
};
type Page = keyof typeof pages;
const menu = Object.keys(pages) as Page[];
export function navigation(role: Role) {
  return menu.filter((p) =>
    p === "Central de necessidades"
      ? role === "buyer"
      : role === "requester"
        ? ["Visão geral", "Solicitações", "Produtos"].includes(p)
        : role === "manager" ||
          !["Central de aprovação", "Autorização comercial"].includes(p),
  );
}
function Dashboard({ ctx, go }: { ctx: Context; go: (p: Page) => void }) {
  const { data, role } = ctx;
  const req = visibleRequests(data, role);
  const count = (state: string) => req.filter((r) => r.status === state).length;
  const metrics: [string, number, Page][] = [
    ["Solicitações", req.length, "Solicitações"],
    [
      "Em avaliação",
      count("Aguardando aprovação"),
      role === "manager" ? "Central de aprovação" : "Solicitações",
    ],
    [
      "Em cotação",
      count("Em cotação"),
      role === "requester" ? "Solicitações" : "Cotações",
    ],
    ["Formalizadas", count("Atendida"), "Solicitações"],
  ];
  if (role !== "requester")
    metrics.push(
      ["Rodadas abertas", data.rounds.filter((q) => q.open).length, "Cotações"],
      role === "manager"
        ? [
            "Itens a autorizar",
            req.reduce(
              (sum, r) => sum + Object.keys(selections(data, r.n)).length,
              0,
            ),
            "Autorização comercial",
          ]
        : [
            "Pedidos a enviar",
            data.orders.filter((o) => o.state === "waiting").length,
            "Pedidos",
          ],
      [
        "Entregas parciais",
        data.orders.filter((o) => o.state === "partial").length,
        "Recebimentos",
      ],
      ["Com divergências", data.orders.filter(hasIssue).length, "Divergências"],
    );
  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(([label, n, target]) => (
          <button
            key={label}
            className={panel + " text-left hover:border-emerald-600"}
            onClick={() => go(target)}
          >
            <span
              className="float-right rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800"
              aria-hidden
            >
              ↗
            </span>
            <span className="text-slate-600">{label}</span>
            <strong className="block text-3xl">{n}</strong>
          </button>
        ))}
      </div>
      <section className={panel}>
        <div className="flex flex-wrap justify-between gap-2">
          <h2>Solicitações recentes</h2>
          <button
            className="font-bold text-emerald-800"
            onClick={() => go("Solicitações")}
          >
            Ver todas →
          </button>
        </div>
        <div className="divide-y divide-slate-100">
          {req.slice(0, 5).map((r) => (
            <div
              key={r.n}
              className="grid items-center gap-2 py-3 sm:grid-cols-3"
            >
              <div>
                <strong>{requestCode(r.n)}</strong>
                <p className="text-xs text-slate-600">{r.date}</p>
              </div>
              <span>
                {r.sector} · {r.person}
              </span>
              <div className="sm:text-right">
                <Badge state={r.status} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
export function Screen({
  page,
  ctx,
  go,
}: {
  page: Page;
  ctx: Context;
  go: (page: Page) => void;
}) {
  switch (page) {
    case "Visão geral":
      return <Dashboard ctx={ctx} go={go} />;
    case "Solicitações":
    case "Central de aprovação":
      return <Requests ctx={ctx} review={page === "Central de aprovação"} />;
    case "Central de necessidades":
      return <Needs ctx={ctx} />;
    case "Cotações":
      return <Quotes ctx={ctx} />;
    case "Autorização comercial":
      return <Choices ctx={ctx} authorize />;
    case "Pedidos":
    case "Recebimentos":
    case "Divergências":
      return <Orders ctx={ctx} mode={page} />;
    case "Produtos":
      return (
        <List
          rows={CATALOG.filter((p) => p.status === "active").map((p) => ({
            id: p.id,
            status: "",
            search: p.id + " " + p.name,
            body: (
              <>
                <strong>
                  {p.id} · {p.name}
                </strong>{" "}
                · {p.unit} <Badge state="Ativo" />
              </>
            ),
          }))}
        />
      );
    case "Fornecedores":
      return (
        <List
          rows={SUPPLIERS.map((s) => ({
            id: s.id,
            status: "",
            search: s.id + " " + s.name,
            body: (
              <>
                <strong>
                  {s.id} · {s.name}
                </strong>{" "}
                · {s.channel}
              </>
            ),
          }))}
        />
      );
  }
}
export default function Workspace() {
  const [data, setData] = useState(seed);
  const [role, setRole] = useState<Role>("buyer");
  const [page, setPage] = useState<Page>("Visão geral");
  const [notice, setNotice] = useState({ text: "", error: false });
  const [revision, setRevision] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  function go(next: Page) {
    setPage(next);
    setNotice({ text: "", error: false });
    heading.current?.focus();
  }
  const ctx: Context = {
    data,
    role,
    run(change) {
      try {
        const copy = structuredClone(data);
        const text = change(copy);
        setData(copy);
        setRevision((v) => v + 1);
        setNotice({ text, error: false });
        heading.current?.focus();
      } catch (error) {
        setNotice({
          text:
            error instanceof Error
              ? error.message
              : "Não foi possível concluir.",
          error: true,
        });
      }
    },
  };
  return (
    <div
      lang="pt-BR"
      className="min-h-screen bg-[#f4f6f8] font-sans text-sm text-slate-800 [overflow-wrap:anywhere] lg:grid lg:grid-cols-[248px_minmax(0,1fr)] [&_button]:cursor-pointer [&_h2]:text-lg [&_h2]:font-bold [&_summary]:mb-2 [&_summary]:cursor-pointer [&_summary]:font-bold [&_summary]:text-emerald-800 [&_label]:min-w-0 [&_label]:font-medium [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:min-w-0 [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:rounded-lg [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:border [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:border-slate-300 [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:bg-white [&_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:p-2.5 [&_label_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:mt-1 [&_label_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:block [&_label_:is(input:not([type=checkbox],[type=radio]),select,textarea)]:w-full [&_select]:max-w-full [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-teal-500"
    >
      <aside className="bg-[#142c29] p-4 text-white lg:py-8">
        <div className="mb-5 flex items-center gap-2 font-bold">
          <span className="rounded-xl bg-[#2bb381] px-2 py-3 text-lg text-[#092b20]">
            360
          </span>
          <div className="text-lg">
            GestãoCompras
            <span className="block text-xs tracking-widest text-emerald-100">
              DEMONSTRAÇÃO
            </span>
          </div>
        </div>
        <nav
          aria-label="Menu demonstrativo"
          className="flex gap-1 overflow-x-auto p-1 lg:sticky lg:top-3 lg:max-h-[95vh] lg:flex-col"
        >
          {navigation(role).map((p) => (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              className="shrink-0 rounded-lg px-3 py-2.5 text-left text-emerald-50 hover:bg-[#285044] aria-[current=page]:bg-[#285c4e] aria-[current=page]:font-bold"
              onClick={() => go(p)}
            >
              {p}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div>
            <strong>Restaurante Horizonte</strong>
            <p>{who[role]}</p>
          </div>
          <label>
            Perfil simulado
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as Role);
                go("Visão geral");
              }}
            >
              <option value="requester">Solicitante</option>
              <option value="manager">Gerência</option>
              <option value="buyer">Compras</option>
            </select>
          </label>
        </header>
        <main className="mx-auto max-w-7xl space-y-4 p-3 sm:p-6">
          <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#e4efe9] p-3 text-emerald-950">
            <span>
              <strong>Demonstração</strong> · Dados fictícios em memória.
              Recarregar restaura os exemplos.
            </span>
            <button
              className="font-bold underline"
              onClick={() => {
                if (window.confirm("Descartar alterações simuladas?")) {
                  setData(seed());
                  setRevision((v) => v + 1);
                  go("Visão geral");
                }
              }}
            >
              Restaurar exemplos
            </button>
          </div>
          <div>
            <h1
              ref={heading}
              tabIndex={-1}
              className="mb-1 text-3xl font-bold tracking-tight"
            >
              {page}
            </h1>
            <p className="text-slate-600">{pages[page]}</p>
          </div>
          {notice.text && (
            <div
              role={notice.error ? "alert" : "status"}
              className={
                "sticky top-2 z-10 rounded-lg p-3 shadow " +
                (notice.error
                  ? "bg-red-100 text-red-900"
                  : "bg-emerald-900 text-white")
              }
            >
              {notice.text}{" "}
              <button
                className="float-right font-bold"
                aria-label="Fechar mensagem"
                onClick={() => setNotice({ text: "", error: false })}
              >
                ×
              </button>
            </div>
          )}
          <Screen
            key={
              page +
              role +
              (page === "Central de necessidades"
                ? data.groups.length
                : revision)
            }
            ctx={ctx}
            page={page}
            go={go}
          />
          <p className="text-xs text-slate-600">
            Simulação sem autenticação ou envio externo. Prazos, notificações e
            exceções de pedidos ainda não estão implementados.
          </p>
        </main>
      </div>
    </div>
  );
}
