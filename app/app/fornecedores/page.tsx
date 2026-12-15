"use client";
import Link from "next/link";

import { useCallback, useEffect, useState } from "react";

type Supplier = {
  id: string;
  name: string;
  trade_name: string | null;
  cnpj: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  status: string;
};

export default function FornecedoresPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(
    null,
  );

  const [form, setForm] = useState({
    name: "",
    trade_name: "",
    cnpj: "",
    contact_name: "",
    phone: "",
    email: "",
    status: "active",
  });

  const loadSuppliers = useCallback(
    async (isActive: () => boolean = () => true) => {
      try {
        const response = await fetch("/api/suppliers");
        const data = await response.json();

        if (!response.ok || !data.sucesso) {
          throw new Error(data.mensagem || "Erro ao carregar fornecedores.");
        }

        if (isActive()) {
          setSuppliers(data.fornecedores);
          setError("");
        }
        return true;
      } catch (err) {
        if (isActive()) {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar fornecedores.",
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

    void Promise.resolve().then(() => loadSuppliers(() => active));

    return () => {
      active = false;
    };
  }, [loadSuppliers]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function handleEdit(supplier: Supplier) {
    setEditingSupplierId(supplier.id);

    setForm({
      name: supplier.name,
      trade_name: supplier.trade_name || "",
      cnpj: supplier.cnpj || "",
      contact_name: supplier.contact_name || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      status: supplier.status,
    });

    setShowForm(true);
    setMessage("");
    setError("");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const wasEditing = Boolean(editingSupplierId);
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/suppliers", {
        method: editingSupplierId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          ...(editingSupplierId ? { id: editingSupplierId } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.mensagem || "Erro ao cadastrar fornecedor.");
      }

      setMessage(
        wasEditing
          ? "Fornecedor atualizado com sucesso!"
          : "Fornecedor cadastrado com sucesso!",
      );

      setEditingSupplierId(null);

      setForm({
        name: "",
        trade_name: "",
        cnpj: "",
        contact_name: "",
        phone: "",
        email: "",
        status: "active",
      });

      setShowForm(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao cadastrar fornecedor.",
      );
      setSaving(false);
      return;
    }

    const refreshed = await loadSuppliers();
    if (!refreshed) {
      setError(
        "Os dados foram salvos, mas não foi possível atualizar a listagem. Tente recarregá-la.",
      );
    }
    setSaving(false);
  }

  async function handleToggleStatus(supplier: Supplier) {
    setSaving(true);
    setMessage("");
    setError("");
    const nextStatus = supplier.status === "active" ? "inactive" : "active";

    try {
      const response = await fetch("/api/suppliers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: supplier.id,
          name: supplier.name,
          trade_name: supplier.trade_name,
          cnpj: supplier.cnpj,
          contact_name: supplier.contact_name,
          phone: supplier.phone,
          email: supplier.email,
          status: nextStatus,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(
          data.mensagem || "Erro ao atualizar situação do fornecedor.",
        );
      }

      setMessage(
        nextStatus === "active"
          ? "Fornecedor ativado com sucesso!"
          : "Fornecedor inativado com sucesso!",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Erro ao atualizar situação do fornecedor.",
      );
      setSaving(false);
      return;
    }

    const refreshed = await loadSuppliers();
    if (!refreshed) {
      setError(
        "A situação do fornecedor foi alterada, mas não foi possível atualizar a listagem. Tente recarregá-la.",
      );
    }
    setSaving(false);
  }

  const inputClass =
    "w-full rounded-lg border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-5">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Fornecedores</h1>
          <p className="text-sm text-slate-500">
            Cadastro e gestão de fornecedores.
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
              Lista de fornecedores
            </h2>
            <p className="text-sm text-slate-500">
              Total cadastrado: {suppliers.length}
            </p>
          </div>

          <button
            disabled={saving}
            onClick={() => {
              setShowForm(!showForm);
              setEditingSupplierId(null);
              setForm({
                name: "",
                trade_name: "",
                cnpj: "",
                contact_name: "",
                phone: "",
                email: "",
                status: "active",
              });
              setMessage("");
              setError("");
            }}
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {showForm ? "Cancelar" : "+ Novo fornecedor"}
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
              {editingSupplierId ? "Editar fornecedor" : "Novo fornecedor"}
            </h3>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Razão social *
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  disabled={saving}
                  required
                  className={inputClass}
                  placeholder="Nome da empresa"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Nome fantasia
                <input
                  name="trade_name"
                  value={form.trade_name}
                  onChange={handleChange}
                  disabled={saving}
                  className={inputClass}
                  placeholder="Nome fantasia"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                CNPJ
                <input
                  name="cnpj"
                  value={form.cnpj}
                  onChange={handleChange}
                  disabled={saving}
                  className={inputClass}
                  placeholder="Somente números ou com pontuação"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Nome do contato
                <input
                  name="contact_name"
                  value={form.contact_name}
                  onChange={handleChange}
                  disabled={saving}
                  className={inputClass}
                  placeholder="Responsável comercial"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Telefone
                <input
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  disabled={saving}
                  className={inputClass}
                  placeholder="Telefone ou WhatsApp"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                E-mail
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
                  disabled={saving}
                  className={inputClass}
                  placeholder="contato@fornecedor.com.br"
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Situação
                <select
                  name="status"
                  value={form.status}
                  disabled={saving}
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
                  : editingSupplierId
                    ? "Salvar alterações"
                    : "Cadastrar fornecedor"}
              </button>
            </div>
          </form>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-6 text-sm text-slate-500">
              Carregando fornecedores...
            </p>
          ) : suppliers.length === 0 ? (
            <div className="p-10 text-center">
              <h3 className="font-semibold text-slate-700">
                Nenhum fornecedor cadastrado
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Clique em Novo fornecedor para começar.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Fornecedor</th>
                    <th className="px-6 py-4">CNPJ</th>
                    <th className="px-6 py-4">Contato</th>
                    <th className="px-6 py-4">Telefone</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Ações</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((supplier) => (
                    <tr key={supplier.id}>
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-800">
                          {supplier.trade_name || supplier.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {supplier.name}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {supplier.cnpj || "-"}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {supplier.contact_name || "-"}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {supplier.phone || "-"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            supplier.status === "active"
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {supplier.status === "active" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="flex flex-wrap gap-2 px-6 py-4">
                        <button
                          onClick={() => handleEdit(supplier)}
                          disabled={saving}
                          className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleToggleStatus(supplier)}
                          disabled={saving}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {supplier.status === "active" ? "Inativar" : "Ativar"}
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
