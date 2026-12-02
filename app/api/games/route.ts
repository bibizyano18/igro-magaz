// Возвращает каталог игр и персональное состояние вишлиста.

import { NextResponse } from "next/server";
import { getGames } from "@/app/lib/games";

// Ответ зависит от cookie конкретного запроса и не является общим кэшем.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const games = await getGames();
    return NextResponse.json({ games });
  } catch {
    // Не раскрываем клиенту объект ошибки подключения или DATABASE_URL.
    return NextResponse.json(
      { error: "Не удалось загрузить каталог игр" },
      { status: 500 },
    );
  }
}
