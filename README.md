<div align="center">

# 🃏 Carta — Клуб карточных игр

**Премиальный настольный карточный клуб для Windows: 18 классических и казино-игр за фотореалистичным столом с 3D-физикой карт и живыми фишками.**

![Platform](https://img.shields.io/badge/Windows-WebView2%20%2F%20.NET-0078D6?style=for-the-badge&logo=windows&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Vite-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Release](https://img.shields.io/badge/Release-v3.2.0-D4AF37?style=for-the-badge)

[**⬇️ Скачать Carta.exe (Releases)**](https://github.com/inderdrag/Carta/releases)

</div>

---

## ✨ О проекте

**Carta** объединяет **18 карточных игр** в одном эстетичном десктопном приложении без лишнего шума и прокрутки. Каждый стол оформлен с PBR-сукном и ореховыми 3D-бортами, а карты ощущаются физически: инерция при перетаскивании, эффект **3D Card Squeeze**, золотое тиснение фольгой и живой звук фоли-эффектов.

## 🎴 18 игр в 5 категориях

| Категория | Игры |
|---|---|
| 🇷🇺 **Русская и классическая школа** | Подкидной дурак, Переводной дурак, Пьяница (War), Сундучки |
| 🎰 **Казино и покер на ставки** | Техасский холдем, 5-Card Draw, Блэкджек 21, Баккара, Hi-Lo |
| 👑 **Взяточные с марьяжами** | Тысяча (1000), Червы (Hearts), Пики (Spades) |
| 🧩 **Пасьянсы** | Косынка (Klondike), Паук (Spider), Солитёр (FreeCell), Пирамида 13 |
| ⚡ **Сброс и комбинации** | Сто одно (101), Джин-рамми (Gin Rummy) |

## 🚀 Ключевые особенности

- 🖐️ **Живая физика и анимации** — Drag & Drop с инерцией, **3D Card Squeeze**, анимированная раздача, физическая стопка «Бито» и полёт глиняных фишек.
- 🏛️ **4 VIP-зала лиг и турниры** — 8-местный Sit & Go Cup, Хранилище (Vault), Аукцион и внутриигровая экономика.
- 🎨 **Коллекция рубашек и киношный свет** — 8 дизайнерских рубашек (`Monte Carlo Emerald`, `Obsidian Gold`, `Imperial Crimson`, `Russian Satin` и др.), текстура льна и динамический блик фольги.
- 🔊 **Атмосферный звук** — процедурные и фоли-эффекты тасования, раздачи и ставок.
- 🖥️ **Нативный Windows-шелл** — упаковано в автономный `.exe` на `.NET + WebView2`.

## 📥 Скачать и запустить

1. Откройте раздел [**Releases**](https://github.com/inderdrag/Carta/releases) и скачайте последнюю версию **`Carta.exe`**.
2. Запустите файл — установка дополнительных зависимостей не требуется.

## 🛠️ Стек технологий

- **Frontend:** TypeScript, React, Framer Motion, Vite
- **Desktop Shell:** C#, .NET (Windows Forms + Microsoft Edge WebView2)

## 💻 Локальная разработка

```bash
npm install
npm run dev        # запуск dev-сервера на localhost:5179
npm run build:exe  # сборка автономного Carta.exe
```