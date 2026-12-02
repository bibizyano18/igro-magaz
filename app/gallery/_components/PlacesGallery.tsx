// Загружает каталог из API, управляет карточками, выбранной игрой
// и модальным окном с картой.

"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import type { GameDTO } from "@/app/lib/dto";
import FavoriteButton from "@/app/ui/FavoriteButton";
import { useAuth } from "@/app/providers/AuthProvider";
import PhotoMap from "./PhotoMap";
import PhotoModal from "./PhotoModal";
import styles from "./PlacesGallery.module.css";

// Объявляем основной компонент этого файла.
export default function PlacesGallery() {
  const { status } = useAuth();
  const [games, setGames] = useState<GameDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<GameDTO | null>(null);
  const [returnFocusTo, setReturnFocusTo] = useState<HTMLButtonElement | null>(
    null,
  );

  // Повторная загрузка вызывается кнопкой после сетевой ошибки.
  const retry = useCallback(() => setReloadKey((value) => value + 1), []);

  // Читаем данные с сервера; при смене сессии обновляем isFavorite.
  useEffect(() => {
    const controller = new AbortController();

    async function loadGames() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/games", {
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal,
        });

        if (!response.ok) throw new Error("Не удалось загрузить каталог игр");

        const payload = (await response.json()) as { games: GameDTO[] };
        if (!controller.signal.aborted) setGames(payload.games);
      } catch (value) {
        // Игнорируем ожидаемую отмену при размонтировании компонента.
        if (value instanceof DOMException && value.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setError(value instanceof Error ? value.message : "Ошибка загрузки");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadGames();
    return () => controller.abort();
  }, [reloadKey, status]);

  const openFromCard = useCallback((game: GameDTO, button: HTMLButtonElement) => {
    // Сохраняем кнопку-триггер для возврата фокуса после закрытия окна.
    setReturnFocusTo(button);
    setSelected(game);
  }, []);

  // Обработчик карты не пересоздаётся между рендерами: иначе эффект карты
  // выполнялся бы заново при каждом изменении выбранной игры.
  const openFromMap = useCallback((game: GameDTO) => {
    // Метка карты управляется внешним canvas API: фокус возвращаем лишь логично.
    setReturnFocusTo(null);
    setSelected(game);
  }, []);

  const closeModal = useCallback(() => {
    setSelected(null);
  }, []);

  // Один и тот же server toggle используется карточкой и модальным окном.
  const handleFavoriteChange = useCallback((game: GameDTO, next: boolean) => {
    setGames((current) =>
      current.map((item) =>
        item.id === game.id ? { ...item, isFavorite: next } : item,
      ),
    );
    setSelected((current) =>
      current && current.id === game.id
        ? { ...current, isFavorite: next }
        : current,
    );
  }, []);

  if (loading) {
    return <p role="status">Загрузка каталога игр…</p>;
  }

  if (error && games.length === 0) {
    return (
      <div role="alert">
        <p>{error}</p>
        <button type="button" onClick={retry}>
          Повторить
        </button>
      </div>
    );
  }

  if (games.length === 0) {
    return <p>Игры пока не добавлены.</p>;
  }

  return (
    <>
      {error ? <p role="alert">{error}</p> : null}

      <div className={styles.grid}>
        {games.map((game, index) => (
          <article className={styles.cardItem} key={game.id}>
            <button
              className={styles.card}
              type="button"
              onClick={(event) => openFromCard(game, event.currentTarget)}
            >
              <span className={styles.imageWrap}>
                {/* Первые две карточки видны на первом экране: грузим их с приоритетом. */}
                <Image
                  src={game.image}
                  alt={game.imageAlt}
                  fill
                  priority={index < 2}
                  loading={index < 2 ? undefined : "lazy"}
                  sizes="(max-width: 30rem) calc(100vw - 2rem), (max-width: 48rem) 50vw, (max-width: 75rem) 30vw, 18rem"
                  className={styles.image}
                />
              </span>
              <span className={styles.cardBody}>
                <span className={styles.title}>{game.storeName}</span>
                <span className={styles.summary}>{game.storeAddress}</span>
              </span>
            </button>
            <div className={styles.cardFooter}>
              <FavoriteButton
                gameId={game.slug}
                title={game.title}
                isFavorite={game.isFavorite}
                onChange={(next) => handleFavoriteChange(game, next)}
              />
            </div>
          </article>
        ))}
      </div>

      <p className={styles.demoNote}>
        Магазины — учебные данные: адреса и координаты приведены для отработки
        интерфейса.
      </p>

      <PhotoMap games={games} onSelect={openFromMap} />

      {selected ? (
        <PhotoModal
          game={selected}
          onClose={closeModal}
          returnFocusTo={returnFocusTo}
          onFavoriteChange={(next) => handleFavoriteChange(selected, next)}
        />
      ) : null}
    </>
  );
}
