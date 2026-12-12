import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validStatuses = ["active", "inactive"] as const;

type ProductStatus = (typeof validStatuses)[number];
type JsonObject = Record<string, unknown>;

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuidPattern.test(value);
}

function isProductStatus(value: unknown): value is ProductStatus {
  return (
    typeof value === "string" && validStatuses.includes(value as ProductStatus)
  );
}

function isDatabaseErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

async function readJsonObject(request: Request): Promise<JsonObject | null> {
  try {
    const body: unknown = await request.json();
    return isJsonObject(body) ? body : null;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const restaurantId = new URL(request.url).searchParams.get("restaurant_id");

  if (!isUuid(restaurantId)) {
    return NextResponse.json(
      {
        sucesso: false,
        mensagem: "Um ID de restaurante válido é obrigatório.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await getDb().query(
      `SELECT
        id,
        restaurant_id,
        name,
        unit,
        status,
        created_at,
        updated_at
      FROM public.products
      WHERE restaurant_id = $1
      ORDER BY name ASC`,
      [restaurantId],
    );

    return NextResponse.json({
      sucesso: true,
      produtos: result.rows,
    });
  } catch (error) {
    console.error("Erro ao buscar produtos:", error);

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao buscar produtos." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const body = await readJsonObject(request);

  if (!body) {
    return NextResponse.json(
      { sucesso: false, mensagem: "O corpo da requisição é inválido." },
      { status: 400 },
    );
  }

  const { restaurant_id: restaurantId, name, unit } = body;
  const status = body.status === undefined ? "active" : body.status;

  if (
    !isUuid(restaurantId) ||
    typeof name !== "string" ||
    !name.trim() ||
    typeof unit !== "string" ||
    !unit.trim()
  ) {
    return NextResponse.json(
      {
        sucesso: false,
        mensagem:
          "Restaurante, nome e unidade do produto são obrigatórios e devem ser válidos.",
      },
      { status: 400 },
    );
  }

  if (!isProductStatus(status)) {
    return NextResponse.json(
      {
        sucesso: false,
        mensagem: "O status deve ser active ou inactive.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await getDb().query(
      `INSERT INTO public.products (
        restaurant_id,
        name,
        unit,
        status
      )
      VALUES ($1, $2, $3, $4)
      RETURNING *`,
      [restaurantId, name.trim(), unit.trim(), status],
    );

    return NextResponse.json(
      {
        sucesso: true,
        mensagem: "Produto cadastrado com sucesso.",
        produto: result.rows[0],
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Erro ao cadastrar produto:", error);

    if (isDatabaseErrorCode(error, "23503")) {
      return NextResponse.json(
        { sucesso: false, mensagem: "Restaurante não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao cadastrar produto." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const body = await readJsonObject(request);

  if (!body) {
    return NextResponse.json(
      { sucesso: false, mensagem: "O corpo da requisição é inválido." },
      { status: 400 },
    );
  }

  const { id, restaurant_id: restaurantId, name, unit } = body;
  let status: ProductStatus | null = null;

  if (body.status !== undefined) {
    if (!isProductStatus(body.status)) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "O status deve ser active ou inactive.",
        },
        { status: 400 },
      );
    }

    status = body.status;
  }

  if (!isUuid(id) || !isUuid(restaurantId)) {
    return NextResponse.json(
      {
        sucesso: false,
        mensagem: "ID do produto e ID do restaurante devem ser válidos.",
      },
      { status: 400 },
    );
  }

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof unit !== "string" ||
    !unit.trim()
  ) {
    return NextResponse.json(
      {
        sucesso: false,
        mensagem: "Nome e unidade do produto são obrigatórios.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await getDb().query(
      `UPDATE public.products
       SET
         name = $1,
         unit = $2,
         status = COALESCE($3, status),
         updated_at = NOW()
       WHERE id = $4
         AND restaurant_id = $5
       RETURNING *`,
      [name.trim(), unit.trim(), status, id, restaurantId],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { sucesso: false, mensagem: "Produto não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      sucesso: true,
      mensagem: "Produto atualizado com sucesso.",
      produto: result.rows[0],
    });
  } catch (error) {
    console.error("Erro ao atualizar produto:", error);

    if (isDatabaseErrorCode(error, "23503")) {
      return NextResponse.json(
        { sucesso: false, mensagem: "Restaurante não encontrado." },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao atualizar produto." },
      { status: 500 },
    );
  }
}
