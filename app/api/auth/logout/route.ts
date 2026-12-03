// Завершает stateless-сессию удалением cookie в браузере.

import { NextResponse } from "next/server";
import { deleteSession } from "@/app/lib/auth";

export async function POST() {
  try {
    await deleteSession();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { errors: ["Не удалось завершить сеанс"] },
      { status: 500 },
    );
  }
}
