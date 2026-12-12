"use client";
import { ACTIVE_RESTAURANT_ID } from "@/lib/restaurant";
import Link from "next/link";

import { useEffect, useState } from "react";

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

  async function loadSuppliers() {
    try {
      const response = await fetch("/api/suppliers");
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.mensagem || "Erro ao carregar fornecedores.");
      }

      setSuppliers(data.fornecedores);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao carregar fornecedores.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function fetchSuppliers() {
      try {
        const response = await fetch("/api/suppliers");
        const data = await response.json();

        if (!response.ok || !data.sucesso) {
          throw new Error(data.mensagem || "Erro ao carregar fornecedores.");
        }

        if (active) {
          setSuppliers(data.fornecedores);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Erro ao carregar fornecedores.",
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchSuppliers();

    return () => {
      active = false;
    };
  }, []);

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
          restaurant_id: ACTIVE_RESTAURANT_ID,
          ...(editingSupplierId ? { id: editingSupplierId } : {}),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.sucesso) {
        throw new Error(data.mensagem || "Erro ao cadastrar fornecedor.");
      }

      setMessage(
        editingSupplierId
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
      await loadSuppliers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erro ao cadastrar fornecedor.",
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
                  className={inputClass}
                  placeholder="contato@fornecedor.com.br"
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
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                          {supplier.status === "active" ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleEdit(supplier)}
                          className="rounded-lg border border-blue-300 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                        >
                          Editar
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
