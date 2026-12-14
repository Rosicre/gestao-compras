"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Product = {
  id: string;
  name: string;
  unit: string;
  status: string;
};

const emptyForm = {
  name: "",
  unit: "",
  status: "active",
};

export default function ProdutosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const loadProducts = useCallback(
    async (isActive: () => boolean = () => true) => {
      try {
        const response = await fetch("/api/products");
        const data = await response.json();

        if (!response.ok || !data.sucesso) {
          throw new Error(data.mensagem || "Erro ao carregar produtos.");
        }

        if (isActive()) {
          setProducts(data.produtos);
          setError("");
        }
        return true;
      } catch (err) {
        if (isActive()) {
          setError(
            err instanceof Error ? err.message : "Erro ao carregar produtos.",
          );
        }
        return false;
      } finally {
        if (isActive()) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => loadProducts(() => active));

    return () => {
      active = false;
    };
  }, [loadProducts]);

  function handleEdit(product: Product) {
    setEditingProductId(product.id);
    setForm({
      name: product.name,
      unit: product.unit,
      status: product.status,
    });
    setShowForm(true);
    setMessage("");
    setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    let saveMessage: string;

    try {
      const response = await fetch("/api/products", {
        method: editingProductId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          ...(editingProductId ? { id: editingProductId } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.mensagem || "Erro ao salvar produto.");
      }

      saveMessage = editingProductId
        ? "Produto atualizado com sucesso!"
        : "Produto cadastrado com sucesso!";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar produto.");
      setSaving(false);
      return;
    }

    setMessage(saveMessage);
    setError("");
    setEditingProductId(null);
    setForm(emptyForm);
    setShowForm(false);
    const refreshed = await loadProducts();
    if (!refreshed) {
      setError(
        "O produto foi salvo, mas não foi possível atualizar a lista. Tente recarregá-la.",
      );
    }
    setSaving(false);
  }

  async function handleToggleStatus(product: Product) {
    setSaving(true);
    setMessage("");
    setError("");
    const nextStatus = product.status === "active" ? "inactive" : "active";

    try {
      const response = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: product.id,
          name: product.name,
          unit: product.unit,
          status: nextStatus,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(
          data.mensagem || "Erro ao atualizar situação do produto.",
        );
      }

      setMessage(
        nextStatus === "active"
          ? "Produto ativado com sucesso!"
          : "Produto inativado com sucesso!",
      );
      const refreshed = await loadProducts();
      if (!refreshed) {
        setError(
          "A situação do produto foi alterada, mas não foi possível atualizar a lista. Tente recarregá-la.",
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar situação do produto.",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Produtos</h1>
          <p className="text-sm text-slate-500">
            Cadastro e gestão de produtos.
          </p>
        </div>

        <Link
          href="/"
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Voltar ao painel
        </Link>
      </header>

      <main className="mx-auto max-w-6xl p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-800">
              Lista de produtos
            </h2>
            <p className="text-sm text-slate-500">
              Total cadastrado: {products.length}
            </p>
          </div>

          <button
            onClick={() => {
              setShowForm(!showForm);
              setEditingProductId(null);
              setForm(emptyForm);
              setMessage("");
              setError("");
            }}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {showForm ? "Cancelar" : "+ Novo produto"}
          </button>
        </div>

        {message && (
          <div className="mb-5 rounded-lg bg-green-100 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && (
          <div className="mb-5 rounded-lg bg-red-100 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h3 className="mb-5 text-lg font-semibold text-slate-800">
              {editingProductId ? "Editar produto" : "Novo produto"}
            </h3>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Nome do produto *
                <input
                  name="name"
                  value={form.name}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }))
                  }
                  required
                  className={inputClass}
                  placeholder="Nome do produto"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Unidade *
                <input
                  name="unit"
                  value={form.unit}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      unit: event.target.value,
                    }))
                  }
                  required
                  className={inputClass}
                  placeholder="Ex.: kg, unidade, litro"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Situação
                <select
                  name="status"
                  value={form.status}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      status: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                </select>
              </label>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving
                  ? "Salvando..."
                  : editingProductId
                    ? "Salvar alterações"
                    : "Cadastrar produto"}
              </button>
            </div>
          </form>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">Carregando produtos...</p>
          ) : products.length === 0 ? (
            <div className="p-10 text-center">
              <h3 className="font-semibold text-slate-700">
                Nenhum produto cadastrado
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Clique em Novo produto para começar.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Produto</th>
                    <th className="px-6 py-4">Unidade</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Ações</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="px-6 py-4 font-medium text-slate-800">
                        {product.name}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {product.unit}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            product.status === "active"
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {product.status === "active" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="flex flex-wrap gap-2 px-6 py-4">
                        <button
                          onClick={() => handleEdit(product)}
                          disabled={saving}
                          className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleToggleStatus(product)}
                          disabled={saving}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {product.status === "active" ? "Inativar" : "Ativar"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
