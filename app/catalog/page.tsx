// Строит каталог карточек из PostgreSQL через серверный слой DTO.

import Link from "next/link";
import { getGames } from "../lib/games";
import FavoriteButton from "../ui/FavoriteButton";

// Страница зависит от cookie текущего пользователя.
export const dynamic = "force-dynamic";

// Объявляем основной компонент этого файла.
export default async function CatalogPage() {
  const games = await getGames();

  // Возвращаем JSX-разметку, которую React выведет на странице.
  return (
    <main className="container">
      <h1 className="title">Каталог игр</h1>
      <p className="subtitle">Игры из базы данных с личным вишлистом</p>
      <div className="card-grid">
        {games.map((game) => (
          <article className="card" key={game.id}>
            <h2>{game.title}</h2>
            <p>{game.summary}</p>
            <p>
              {game.genre} · {game.platform} · {game.price} ₽
            </p>
            <div className="card-actions">
              <Link href={`/catalog/${game.slug}`}>Подробнее</Link>
              <FavoriteButton
                gameId={game.slug}
                title={game.title}
                isFavorite={game.isFavorite}
              />
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
