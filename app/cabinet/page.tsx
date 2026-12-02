// Показывает состояние гостя, данные пользователя и вишлист из базы.

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GameDTO } from "../lib/dto";
import { useAuth } from "../providers/AuthProvider";
import FavoriteButton from "../ui/FavoriteButton";

// Объявляем основной компонент этого файла.
export default function CabinetPage() {
  const { user, loading, logout, refresh } = useAuth();
  const [games, setGames] = useState<GameDTO[]>([]);
  const [wishlistLoading, setWishlistLoading] = useState(true);

  // Загружаем каталог с серверным полем isFavorite.
  useEffect(() => {
    if (loading || !user) return;

    const controller = new AbortController();

    async function load() {
      setWishlistLoading(true);
      try {
        const response = await fetch("/api/games", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });

        if (response.status === 401) {
          await refresh();
          return;
        }
        if (!response.ok) throw new Error("Не удалось загрузить вишлист");

        const payload = (await response.json()) as { games: GameDTO[] };
        if (!controller.signal.aborted) setGames(payload.games);
      } catch {
        // Оставляем прежнее состояние: сетевая ошибка не ломает UI.
      } finally {
        if (!controller.signal.aborted) setWishlistLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [loading, user, refresh]);

  // Пока сервер отвечает на /api/auth/me, не показываем ложного гостя.
  if (loading) {
    return (
      <main className="container">
        <h1 className="title">Личный кабинет</h1>
        <p>Проверяем сессию…</p>
      </main>
    );
  }

  // Для гостя предлагаем перейти на форму входа.
  if (!user) {
    return (
      <main className="container">
        <h1 className="title">Личный кабинет</h1>
        <p className="demo-warning">Пользователь не вошёл.</p>
        <Link className="primary-link" href="/auth/login">
          Перейти ко входу
        </Link>
      </main>
    );
  }

  // Отбираем игры каталога, добавленные в вишлист на сервере.
  const wishlistGames = games.filter((game) => game.isFavorite);

  // Для пользователя выводим его данные и кнопку выхода.
  return (
    <main className="container">
      <h1 className="title">Личный кабинет</h1>
      <p className="subtitle">Данные получены из базы данных через API</p>
      <dl className="profile-list">
        <dt>Имя</dt>
        <dd>{user.name}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
      </dl>

      <section className="section">
        <h2>Вишлист</h2>
        {wishlistLoading ? (
          <p>Загружаем избранное…</p>
        ) : wishlistGames.length === 0 ? (
          <p>
            Вишлист пуст. <Link href="/catalog">Добавьте игры в каталоге</Link>.
          </p>
        ) : (
          <>
            <p>
              Всего игр: {wishlistGames.length}. Список хранится в базе и
              восстанавливается после перезагрузки страницы.
            </p>
            <ul className="wishlist-list">
              {wishlistGames.map((game) => (
                <li className="wishlist-item" key={game.id}>
                  <span className="wishlist-item__info">
                    <Link href={`/catalog/${game.slug}`}>{game.title}</Link>
                    <small>
                      {game.genre} · {game.platform} · {game.price} ₽
                    </small>
                  </span>
                  <FavoriteButton
                    gameId={game.slug}
                    title={game.title}
                    isFavorite={game.isFavorite}
                    onChange={(next) =>
                      setGames((current) =>
                        current.map((item) =>
                          item.id === game.id
                            ? { ...item, isFavorite: next }
                            : item,
                        ),
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="section">
        <h2>Купленные игры</h2>
        <p>Здесь появятся купленные игры после подключения оплаты.</p>
      </section>

      <button type="button" onClick={() => void logout()}>
        Выйти
      </button>
    </main>
  );
}
