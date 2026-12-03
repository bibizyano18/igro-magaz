// Возвращает безопасные данные текущего пользователя или null для гостя.

import { NextResponse } from "next/server";
import { getCurrentUser } from "@/app/lib/current-user";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json({ user });
  } catch {
    return NextResponse.json(
      { error: "Не удалось проверить сеанс" },
      { status: 500 },
    );
  }
}
