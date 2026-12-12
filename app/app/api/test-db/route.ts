import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const result = await getDb().query(
      "SELECT NOW() AS horario, version() AS banco",
    );

    return NextResponse.json({
      conectado: true,
      mensagem: "Conexão com PostgreSQL realizada com sucesso!",
      horario: result.rows[0].horario,
      banco: result.rows[0].banco,
    });
  } catch (error) {
    console.error("Erro na conexão:", error);

    return NextResponse.json(
      {
        conectado: false,
        mensagem: "Não foi possível conectar ao PostgreSQL.",
      },
      { status: 500 },
    );
  }
}
