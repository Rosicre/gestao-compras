"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const menuItems = [
  "Visão geral",
  "Fornecedores",
  "Produtos",
  "Cotações",
  "Pedidos",
  "Recebimentos",
  "Ocorrências",
  "Análise de preços",
];

type Restaurant = {
  id: string;
  name: string;
  legal_name: string | null;
  cnpj: string | null;
  status: string;
  created_at: string;
};

export default function Home() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRestaurants() {
      try {
        const response = await fetch("/api/restaurants");

        if (!response.ok) {
          throw new Error("Não foi possível buscar os restaurantes.");
        }

        const data = await response.json();

        if (!data.sucesso) {
          throw new Error("A API não conseguiu carregar os restaurantes.");
        }

        setRestaurants(data.restaurantes);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Ocorreu um erro inesperado.",
        );
      } finally {
        setLoading(false);
      }
    }

    loadRestaurants();
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* MENU LATERAL */}
      <aside className="hidden w-64 flex-col bg-slate-900 text-white md:flex">
        <div className="border-b border-slate-700 p-6">
          <h1 className="text-xl font-bold">Gestão de Compras</h1>
          <p className="mt-1 text-sm text-slate-400">
            Sistema para restaurantes
          </p>
        </div>

        <nav className="flex-1 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Menu principal
          </p>

          {menuItems.map((item) => {
            const className = `mb-1 cursor-pointer rounded-lg px-4 py-3 text-sm transition ${
              item === "Visão geral"
                ? "bg-blue-600 text-white"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`;

            return item === "Fornecedores" ? (
              <Link key={item} href="/fornecedores" className={className}>
                {item}
              </Link>
            ) : item === "Produtos" ? (
              <Link key={item} href="/produtos" className={className}>
                {item}
              </Link>
            ) : (
              <div key={item} className={className}>
                {item}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-700 p-4 text-xs text-slate-400">
          Gestão de Compras · Versão 1.0
        </div>
      </aside>

      {/* ÁREA PRINCIPAL */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* CABEÇALHO */}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Visão geral</h2>
            <p className="text-sm text-slate-500">
              Acompanhe a gestão de compras do restaurante.
            </p>
          </div>

          <div className="rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700">
            Dom Marv
          </div>
        </header>

        {/* CONTEÚDO */}
        <main className="flex-1 p-6">
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-slate-800">
              Módulos do sistema
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Acesse as principais áreas de controle.
            </p>
          </div>

          <section className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Fornecedores", "Cadastro e gestão de fornecedores."],
              ["Produtos", "Cadastro de produtos e unidades."],
              ["Cotações", "Comparação de preços entre fornecedores."],
              ["Pedidos", "Acompanhamento dos pedidos de compra."],
            ].map(([title, description]) => {
              const cardContent = (
                <>
                  <h4 className="font-semibold text-slate-800">{title}</h4>
                  <p className="mt-2 text-sm text-slate-500">{description}</p>
                </>
              );
              const className =
                "rounded-xl border border-slate-200 bg-white p-6 shadow-sm";

              return title === "Fornecedores" ? (
                <Link
                  key={title}
                  href="/fornecedores"
                  className={`${className} block`}
                >
                  {cardContent}
                </Link>
              ) : title === "Produtos" ? (
                <Link key={title} href="/produtos" className={className}>
                  {cardContent}
                </Link>
              ) : (
                <div key={title} className={className}>
                  {cardContent}
                </div>
              );
            })}
          </section>

          {/* RESTAURANTES CADASTRADOS */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-6">
              <h3 className="text-lg font-semibold text-slate-800">
                Restaurantes cadastrados
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Dados carregados diretamente do banco de dados.
              </p>
            </div>

            {loading && (
              <p className="p-6 text-sm text-slate-500">
                Carregando restaurantes...
              </p>
            )}

            {error && <p className="p-6 text-sm text-red-600">{error}</p>}

            {!loading && !error && restaurants.length === 0 && (
              <p className="p-6 text-sm text-slate-500">
                Nenhum restaurante cadastrado.
              </p>
            )}

            {!loading && !error && restaurants.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Nome</th>
                      <th className="px-6 py-4">Razão social</th>
                      <th className="px-6 py-4">CNPJ</th>
                      <th className="px-6 py-4">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {restaurants.map((restaurant) => (
                      <tr key={restaurant.id}>
                        <td className="px-6 py-4 font-medium text-slate-800">
                          {restaurant.name}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {restaurant.legal_name || "-"}
                        </td>

                        <td className="px-6 py-4 text-slate-600">
                          {restaurant.cnpj || "-"}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-medium ${
                              restaurant.status === "active"
                                ? "bg-green-100 text-green-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {restaurant.status === "active"
                              ? "Ativo"
                              : "Inativo"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!loading && !error && restaurants.length > 0 && (
              <div className="border-t border-slate-200 px-6 py-4 text-sm text-slate-500">
                Total de restaurantes: {restaurants.length}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
