import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const result = await getDb().query(
      `SELECT
        id,
        restaurant_id,
        name,
        trade_name,
        cnpj,
        contact_name,
        phone,
        email,
        status,
        created_at
      FROM suppliers
      ORDER BY name ASC`,
    );

    return NextResponse.json({
      sucesso: true,
      fornecedores: result.rows,
    });
  } catch (error) {
    console.error("Erro ao buscar fornecedores:", error);

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao buscar fornecedores." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      restaurant_id,
      name,
      trade_name,
      cnpj,
      contact_name,
      phone,
      email,
    } = body;

    if (!restaurant_id || !name?.trim()) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Restaurante e nome do fornecedor são obrigatórios.",
        },
        { status: 400 },
      );
    }

    const result = await getDb().query(
      `INSERT INTO suppliers (
        restaurant_id,
        name,
        trade_name,
        cnpj,
        contact_name,
        phone,
        email
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        restaurant_id,
        name.trim(),
        trade_name?.trim() || null,
        cnpj?.replace(/\D/g, "") || null,
        contact_name?.trim() || null,
        phone?.trim() || null,
        email?.trim() || null,
      ],
    );

    return NextResponse.json(
      {
        sucesso: true,
        mensagem: "Fornecedor cadastrado com sucesso.",
        fornecedor: result.rows[0],
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Erro ao cadastrar fornecedor:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Este CNPJ já está cadastrado para este restaurante.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao cadastrar fornecedor." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();

    const {
      id,
      restaurant_id,
      name,
      trade_name,
      cnpj,
      contact_name,
      phone,
      email,
      status,
    } = body;

    if (!id || !restaurant_id || !name?.trim()) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "ID, restaurante e nome do fornecedor são obrigatórios.",
        },
        { status: 400 },
      );
    }

    const result = await getDb().query(
      `UPDATE suppliers
       SET
         name = $1,
         trade_name = $2,
         cnpj = $3,
         contact_name = $4,
         phone = $5,
         email = $6,
         status = $7,
         updated_at = NOW()
       WHERE id = $8
         AND restaurant_id = $9
       RETURNING *`,
      [
        name.trim(),
        trade_name?.trim() || null,
        cnpj?.replace(/\D/g, "") || null,
        contact_name?.trim() || null,
        phone?.trim() || null,
        email?.trim() || null,
        status === "inactive" ? "inactive" : "active",
        id,
        restaurant_id,
      ],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Fornecedor não encontrado.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      sucesso: true,
      mensagem: "Fornecedor atualizado com sucesso.",
      fornecedor: result.rows[0],
    });
  } catch (error) {
    console.error("Erro ao atualizar fornecedor:", error);

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Este CNPJ já está cadastrado para este restaurante.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      {
        sucesso: false,
        mensagem: "Erro ao atualizar fornecedor.",
      },
      { status: 500 },
    );
  }
}
