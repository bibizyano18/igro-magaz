// Переключает вишлист только через серверный API.
// Единственный источник состояния — FavoriteGame в PostgreSQL.

"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "../providers/AuthProvider";

// Типизируем входные свойства компонента.
type FavoriteButtonProps = {
  // Каталог использует slug, серверный маршрут понимает и slug, и UUID.
  gameId: string;
  title: string;
  isFavorite: boolean;
  // Необязательно: родитель может синхронизировать своё состояние DTO.
  onChange?: (next: boolean) => void;
  className?: string;
  activeClassName?: string;
};

// Объявляем основной компонент этого файла.
export default function FavoriteButton({
  gameId,
  title,
  isFavorite,
  onChange,
  className = "wishlist-btn",
  activeClassName = "wishlist-btn_active",
}: FavoriteButtonProps) {
  const { status, refresh } = useAuth();
  const [current, setCurrent] = useState(isFavorite);
  const [syncedFavorite, setSyncedFavorite] = useState(isFavorite);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  // Синхронизируем состояние с серверным DTO при его изменении.
  if (syncedFavorite !== isFavorite) {
    setSyncedFavorite(isFavorite);
    setCurrent(isFavorite);
  }

  // Пока сессия не известна, не показываем ложную ссылку для гостя.
  if (status === "loading") {
    return <span className="wishlist-login">…</span>;
  }

  // Гость не управляет вишлистом: сервер всё равно вернёт 401.
  if (status !== "authenticated") {
    return (
      <Link className="wishlist-login" href="/auth/login">
        Войдите, чтобы вести вишлист
      </Link>
    );
  }

  async function toggle() {
    setPending(true);
    setError("");

    try {
      const response = await fetch(
        `/api/favorites/${encodeURIComponent(gameId)}`,
        {
          method: current ? "DELETE" : "POST",
          credentials: "same-origin",
        },
      );

      if (response.status === 401) {
        // Сессия на сервере больше не действует — синхронизируем UI.
        await refresh();
        throw new Error("Сеанс завершён. Выполните вход снова.");
      }

      if (!response.ok) throw new Error("Не удалось изменить вишлист");

      // Меняем только подтверждённое сервером состояние этой игры.
      setCurrent(!current);
      onChange?.(!current);
    } catch (value) {
      // При ошибке сохраняем прежнее значение.
      setError(value instanceof Error ? value.message : "Ошибка вишлиста");
    } finally {
      setPending(false);
    }
  }

  const label = current
    ? `Убрать из вишлиста: ${title}`
    : `Добавить в вишлист: ${title}`;

  return (
    <>
      <button
        className={current ? `${className} ${activeClassName}` : className}
        type="button"
        disabled={pending}
        aria-pressed={current}
        aria-label={label}
        onClick={() => void toggle()}
      >
        {current ? "В вишлисте ✓" : "Добавить в вишлист"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </>
  );
}
