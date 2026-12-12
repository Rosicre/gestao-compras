import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { query } = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
  getDb: () => ({ query }),
}));

import { GET, PATCH, POST } from "@/app/api/products/route";

const restaurantId = "4e5dd272-7252-4cab-8d1e-517b0ee4bc71";
const productId = "5e5dd272-7252-4cab-8d1e-517b0ee4bc71";
const product = {
  id: productId,
  restaurant_id: restaurantId,
  name: "Arroz",
  unit: "kg",
  status: "active",
};
const inactiveProduct = { ...product, status: "inactive" };

function jsonRequest(method: string, body: unknown) {
  return new Request("http://localhost/api/products", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/products", () => {
  const consoleError = vi
    .spyOn(console, "error")
    .mockImplementation(() => undefined);

  beforeEach(() => {
    query.mockReset();
    consoleError.mockClear();
  });

  afterEach(() => {
    consoleError.mockClear();
  });

  describe("GET", () => {
    it("returns products belonging to the requested restaurant", async () => {
      query.mockResolvedValue({ rows: [product] });

      const response = await GET(
        new Request(
          `http://localhost/api/products?restaurant_id=${restaurantId}`,
        ),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        sucesso: true,
        produtos: [product],
      });
      expect(query).toHaveBeenCalledOnce();
      expect(query.mock.calls[0][0]).toContain("FROM public.products");
      expect(query.mock.calls[0][0]).toContain("WHERE restaurant_id = $1");
      expect(query.mock.calls[0][1]).toEqual([restaurantId]);
    });

    it("rejects a missing or invalid restaurant ID", async () => {
      const response = await GET(
        new Request("http://localhost/api/products?restaurant_id=invalid"),
      );

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });

    it("returns a generic error when the database query fails", async () => {
      query.mockRejectedValue(new Error("internal database detail"));

      const response = await GET(
        new Request(
          `http://localhost/api/products?restaurant_id=${restaurantId}`,
        ),
      );

      expect(response.status).toBe(500);
      const responseBody = await response.json();

      expect(responseBody).toEqual({
        sucesso: false,
        mensagem: "Erro ao buscar produtos.",
      });
      expect(JSON.stringify(responseBody)).not.toContain(
        "internal database detail",
      );
    });
  });

  describe("POST", () => {
    it("creates a product and trims its name and unit", async () => {
      query.mockResolvedValue({ rows: [product] });

      const response = await POST(
        jsonRequest("POST", {
          restaurant_id: restaurantId,
          name: "  Arroz  ",
          unit: " kg ",
        }),
      );

      expect(response.status).toBe(201);
      await expect(response.json()).resolves.toEqual({
        sucesso: true,
        mensagem: "Produto cadastrado com sucesso.",
        produto: product,
      });
      expect(query.mock.calls[0][0]).toContain("INSERT INTO public.products");
      expect(query.mock.calls[0][1]).toEqual([
        restaurantId,
        "Arroz",
        "kg",
        "active",
      ]);
    });

    it.each([
      [{ name: "Arroz", unit: "kg" }],
      [{ restaurant_id: "invalid", name: "Arroz", unit: "kg" }],
      [{ restaurant_id: restaurantId, name: "  ", unit: "kg" }],
      [{ restaurant_id: restaurantId, name: "Arroz", unit: "  " }],
    ])("rejects missing or invalid required fields: %o", async (body) => {
      const response = await POST(jsonRequest("POST", body));

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });

    it("rejects an unsupported status", async () => {
      const response = await POST(
        jsonRequest("POST", {
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
          status: "paused",
        }),
      );

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });

    it("does not expose database errors to the client", async () => {
      query.mockRejectedValue(new Error("internal database detail"));

      const response = await POST(
        jsonRequest("POST", {
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
        }),
      );
      const responseBody = await response.json();

      expect(response.status).toBe(500);
      expect(responseBody.mensagem).toBe("Erro ao cadastrar produto.");
      expect(JSON.stringify(responseBody)).not.toContain(
        "internal database detail",
      );
    });

    it("returns not found when the restaurant does not exist", async () => {
      query.mockRejectedValue({ code: "23503" });

      const response = await POST(
        jsonRequest("POST", {
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
        }),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        sucesso: false,
        mensagem: "Restaurante não encontrado.",
      });
    });
  });

  describe("PATCH", () => {
    it("updates a product scoped to its restaurant", async () => {
      query.mockResolvedValue({ rows: [inactiveProduct], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "  Arroz integral  ",
          unit: " pacote ",
          status: "inactive",
        }),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        sucesso: true,
        mensagem: "Produto atualizado com sucesso.",
        produto: inactiveProduct,
      });
      expect(query.mock.calls[0][0]).toContain("updated_at = NOW()");
      expect(query.mock.calls[0][0]).toContain("WHERE id = $4");
      expect(query.mock.calls[0][0]).toContain("AND restaurant_id = $5");
      expect(query.mock.calls[0][1]).toEqual([
        "Arroz integral",
        "pacote",
        "inactive",
        productId,
        restaurantId,
      ]);
    });

    it("preserves inactive status when the request omits status", async () => {
      const updatedProduct = { ...inactiveProduct, name: "Arroz integral" };
      query.mockResolvedValue({ rows: [updatedProduct], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz integral",
          unit: "kg",
        }),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        sucesso: true,
        produto: { status: "inactive" },
      });
      expect(query.mock.calls[0][0]).toContain("status = COALESCE($3, status)");
      expect(query.mock.calls[0][1]).toEqual([
        "Arroz integral",
        "kg",
        null,
        productId,
        restaurantId,
      ]);
    });

    it("preserves status when changing both name and unit without status", async () => {
      const updatedProduct = {
        ...inactiveProduct,
        name: "Arroz integral",
        unit: "pacote",
      };
      query.mockResolvedValue({ rows: [updatedProduct], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz integral",
          unit: "pacote",
        }),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        sucesso: true,
        produto: {
          name: "Arroz integral",
          unit: "pacote",
          status: "inactive",
        },
      });
      expect(query.mock.calls[0][1]).toEqual([
        "Arroz integral",
        "pacote",
        null,
        productId,
        restaurantId,
      ]);
    });

    it("can explicitly reactivate an inactive product", async () => {
      query.mockResolvedValue({ rows: [product], rowCount: 1 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
          status: "active",
        }),
      );

      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        sucesso: true,
        produto: { status: "active" },
      });
      expect(query.mock.calls[0][1]).toEqual([
        "Arroz",
        "kg",
        "active",
        productId,
        restaurantId,
      ]);
    });

    it.each([
      [{ restaurant_id: restaurantId, name: "Arroz", unit: "kg" }],
      [
        {
          id: "invalid",
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
        },
      ],
    ])("rejects a missing or invalid product ID: %o", async (body) => {
      const response = await PATCH(jsonRequest("PATCH", body));

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });

    it("returns not found when the product does not belong to the restaurant", async () => {
      query.mockResolvedValue({ rows: [], rowCount: 0 });

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
          status: "active",
        }),
      );

      expect(response.status).toBe(404);
      await expect(response.json()).resolves.toEqual({
        sucesso: false,
        mensagem: "Produto não encontrado.",
      });
    });

    it.each([
      [
        {
          id: productId,
          restaurant_id: restaurantId,
          name: "  ",
          unit: "kg",
        },
      ],
    ])("rejects invalid product data: %o", async (body) => {
      const response = await PATCH(jsonRequest("PATCH", body));

      expect(response.status).toBe(400);
      expect(query).not.toHaveBeenCalled();
    });

    it("rejects an invalid status", async () => {
      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
          status: "paused",
        }),
      );

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({
        sucesso: false,
        mensagem: "O status deve ser active ou inactive.",
      });
      expect(query).not.toHaveBeenCalled();
    });

    it("returns a generic error when the database update fails", async () => {
      query.mockRejectedValue(new Error("internal database detail"));

      const response = await PATCH(
        jsonRequest("PATCH", {
          id: productId,
          restaurant_id: restaurantId,
          name: "Arroz",
          unit: "kg",
          status: "active",
        }),
      );
      const responseBody = await response.json();

      expect(response.status).toBe(500);
      expect(responseBody.mensagem).toBe("Erro ao atualizar produto.");
      expect(JSON.stringify(responseBody)).not.toContain(
        "internal database detail",
      );
    });
  });
});
