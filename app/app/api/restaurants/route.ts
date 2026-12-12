import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const result = await getDb().query(
      "SELECT * FROM restaurants ORDER BY created_at DESC",
    );

    return NextResponse.json({
      sucesso: true,
      restaurantes: result.rows,
    });
  } catch (error) {
    console.error("Erro ao buscar restaurantes:", error);

    return NextResponse.json(
      { sucesso: false, mensagem: "Erro ao buscar restaurantes." },
      { status: 500 },
    );
  }
}
