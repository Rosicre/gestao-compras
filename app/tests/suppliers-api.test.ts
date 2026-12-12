import { beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: () => ({ query }),
}));

import { GET, PATCH, POST } from "@/app/api/suppliers/route";
import { ACTIVE_RESTAURANT_ID } from "@/lib/restaurant";

const otherRestaurantId = "9e5dd272-7252-4cab-8d1e-517b0ee4bc71";
const supplierId = "7e5dd272-7252-4cab-8d1e-517b0ee4bc71";
const supplier = {
  id: supplierId,
  restaurant_id: ACTIVE_RESTAURANT_ID,
  name: "Fornecedor Exemplo",
  status: "active",
};

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/suppliers", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/suppliers", () => {
  beforeEach(() => {
    query.mockReset();
  });

  describe("GET", () => {
    it("returns only suppliers scoped to the active restaurant", async () => {
      query.mockResolvedValue({ rows: [supplier] });

      const response = await GET();

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        sucesso: true,
        fornecedores: [supplier],
      });
      expect(query).toHaveBeenCalledOnce();
      expect(query.mock.calls[0][0]).toContain("FROM suppliers");
      expect(query.mock.calls[0][0]).toContain("WHERE restaurant_id = $1");
      expect(query.mock.calls[0][1]).toEqual([ACTIVE_RESTAURANT_ID]);
    });
  });

  describe("POST", () => {
    it("always associates the new supplier with the active restaurant", async () => {
      query.mockResolvedValue({ rows: [supplier] });

      const response = await POST(
        jsonRequest("POST", {
          restaurant_id: otherRestaurantId,
          name: "  Fornecedor Exemplo  ",
        }),
      );

      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toMatchObject({
        sucesso: true,
        fornecedor: supplier,
      });
      expect(query.mock.calls[0][0]).toContain("INSERT INTO suppliers");
      expect(query.mock.calls[0][1][0]).toBe(ACTIVE_RESTAURANT_ID);
      expect(query.mock.calls[0][1][1]).toBe("Fornecedor Exemplo");
    });

    it("does not require a client-supplied restaurant ID", async () => {
      query.mockResolvedValue({ rows: [supplier] });

      const response = await POST(
        jsonRequest("POST", { name: "Fornecedor Exemplo" }),
      );

      expect(response.status).toBe(201);
      expect(query.mock.calls[0][1][0]).toBe(ACTIVE_RESTAURANT_ID);
    });

    it("preserves name validation", async () => {
      const response = await POST(jsonRequest("POST", { name: "  " }));

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe("PATCH", () => {
    it("updates by supplier ID within the active restaurant, ignoring client scope", async () => {
      query.mockResolvedValue({ rows: [supplier], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: supplierId,
          restaurant_id: otherRestaurantId,
          name: "Fornecedor Atualizado",
        }),
      );

      expect(response.status).toBe(200);
      expect(query.mock.calls[0][0]).toContain("WHERE id = $8");
      expect(query.mock.calls[0][0]).toContain("AND restaurant_id = $9");
      expect(query.mock.calls[0][0].split("WHERE")[0]).not.toContain(
        "restaurant_id =",
      );
      expect(query.mock.calls[0][1].slice(-2)).toEqual([
        supplierId,
        ACTIVE_RESTAURANT_ID,
      ]);
    });

    it("returns 404 and does not update a supplier outside the active restaurant", async () => {
      query.mockResolvedValue({ rows: [], rowCount: 0 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: supplierId,
          restaurant_id: otherRestaurantId,
          name: "Tentativa de alteração cruzada",
        }),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toMatchObject({
        sucesso: false,
        mensagem: "Fornecedor não encontrado.",
      });
      expect(query.mock.calls[0][1].slice(-1)).toEqual([ACTIVE_RESTAURANT_ID]);
    });

    it("does not require or change the client-supplied restaurant association", async () => {
      query.mockResolvedValue({ rows: [supplier], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: supplierId,
          name: "Fornecedor Atualizado",
        }),
      );

      expect(response.status).toBe(200);
      expect(query.mock.calls[0][0].split("WHERE")[0]).not.toContain(
        "restaurant_id",
      );
      expect(query.mock.calls[0][1].slice(-1)).toEqual([ACTIVE_RESTAURANT_ID]);
    });
  });
});
