import { beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: () => ({ query }),
}));

import { GET } from "@/app/api/suppliers/route";

describe("GET /api/suppliers", () => {
  beforeEach(() => {
    query.mockReset();
  });

  it("returns supplier rows from PostgreSQL", async () => {
    const suppliers = [
      {
        id: "supplier-1",
        name: "Fornecedor Exemplo",
        status: "active",
      },
    ];
    query.mockResolvedValue({ rows: suppliers });

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      sucesso: true,
      fornecedores: suppliers,
    });
    expect(query).toHaveBeenCalledOnce();
    expect(query.mock.calls[0][0]).toContain("FROM suppliers");
  });
});
