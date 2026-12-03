// Проверяет регистрацию, cookie-сессию и сохранение вишлиста после reload.

import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { expect, test } from "@playwright/test";

const prisma = new PrismaClient();
let testEmail = "";
const gameTitle = "Ведьмак 3: Дикая Охота";

test.afterAll(async () => {
  // Удаляем только пользователя, созданного этим тестом.
  if (testEmail) {
    await prisma.user.deleteMany({ where: { email: testEmail } });
  }
  await prisma.$disconnect();
});

test("пользователь регистрируется и сохраняет игру в вишлисте", async ({
  page,
}) => {
  // Уникальный email исключает конфликт с предыдущим локальным запуском.
  testEmail = `e2e-${Date.now()}@example.test`;

  await page.goto("/auth/register");
  await page.getByLabel("Логин").fill("E2E игрок");
  await page.getByLabel("Email").fill(testEmail);
  await page.getByLabel("Пароль", { exact: true }).fill("GamePass_2026!");
  await page.getByLabel("Повторить пароль").fill("GamePass_2026!");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();

  // После успешного API-ответа форма переводит пользователя в кабинет.
  await expect(page).toHaveURL(/\/cabinet$/);

  await page.goto("/gallery");
  await page
    .getByRole("button", { name: `Добавить в вишлист: ${gameTitle}` })
    .click();

  // Сервер подтвердил изменение, поэтому доступно действие удаления.
  await expect(
    page.getByRole("button", { name: `Убрать из вишлиста: ${gameTitle}` }),
  ).toBeVisible();

  // Перезагрузка повторно читает cookie и FavoriteGame из PostgreSQL.
  await page.reload();
  await expect(
    page.getByRole("button", { name: `Убрать из вишлиста: ${gameTitle}` }),
  ).toBeVisible();

  // Завершаем сессию через реальную кнопку пользовательского меню.
  await page.getByRole("button", { name: "Открыть меню" }).click();
  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(
    page.getByRole("link", { name: "Войдите, чтобы вести вишлист" }).first(),
  ).toBeVisible();
});
