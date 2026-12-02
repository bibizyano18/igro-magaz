// Безопасное представление игры, которое получает клиент.
// Здесь нет passwordHash, служебных полей и Decimal-значений.

export type GameDTO = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  genre: string;
  platform: string;
  price: number;
  image: string;
  imageAlt: string;
  storeName: string;
  storeAddress: string;
  latitude: number;
  longitude: number;
  isFavorite: boolean;
};
