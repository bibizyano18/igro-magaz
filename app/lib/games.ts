// Единый серверный источник данных каталога: Prisma → PostgreSQL → DTO.
// isFavorite вычисляется только для пользователя с проверенной сессией.

import { Prisma } from "@prisma/client";
import { getCurrentUser } from "./current-user";
import { prisma } from "./prisma";
import type { GameDTO } from "./dto";

// Выбираем из базы только поля, которые нужны клиенту.
const gameSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  genre: true,
  platform: true,
  price: true,
  image: true,
  imageAlt: true,
  // Координаты хранятся в связанном магазине, а не в игре.
  store: {
    select: { name: true, address: true, latitude: true, longitude: true },
  },
} satisfies Prisma.GameSelect;

type GameRow = Prisma.GameGetPayload<{ select: typeof gameSelect }>;

// Преобразуем строку базы в стабильный DTO без лишних полей.
function toDto(game: GameRow, favoriteIds: Set<string>): GameDTO {
  return {
    id: game.id,
    slug: game.slug,
    title: game.title,
    summary: game.summary,
    genre: game.genre,
    platform: game.platform,
    price: game.price,
    image: game.image,
    imageAlt: game.imageAlt,
    storeName: game.store.name,
    storeAddress: game.store.address,
    // Prisma Decimal не сериализуется в JSON как число — переводим явно.
    latitude: Number(game.store.latitude),
    longitude: Number(game.store.longitude),
    isFavorite: favoriteIds.has(game.id),
  };
}

// Возвращает весь каталог с персональным состоянием избранного.
export async function getGames(): Promise<GameDTO[]> {
  const user = await getCurrentUser();

  const [games, favorites] = await Promise.all([
    prisma.game.findMany({ select: gameSelect, orderBy: { title: "asc" } }),
    user
      ? prisma.favoriteGame.findMany({
          where: { userId: user.id },
          select: { gameId: true },
        })
      : Promise.resolve([]),
  ]);

  const favoriteIds = new Set(favorites.map((item) => item.gameId));
  return games.map((game) => toDto(game, favoriteIds));
}

// Возвращает одну игру по slug каталога или null для неизвестного адреса.
export async function getGameBySlug(slug: string): Promise<GameDTO | null> {
  const user = await getCurrentUser();

  const game = await prisma.game.findUnique({
    where: { slug },
    select: gameSelect,
  });
  if (!game) return null;

  const favorite = user
    ? await prisma.favoriteGame.findUnique({
        where: { userId_gameId: { userId: user.id, gameId: game.id } },
        select: { gameId: true },
      })
    : null;

  const favoriteIds = new Set<string>(favorite ? [favorite.gameId] : []);
  return toDto(game, favoriteIds);
}
