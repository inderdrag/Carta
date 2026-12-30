import type { GameId } from './gameCatalog';

// The image index stays attached to the game when the player filters the gallery.
export const covers: Record<GameId, [position: number, title: string, players: string]> = {
  'durak-podkidnoy': [0, 'Дурак подкидной', '2 игрока'],
  'texas-holdem': [1, 'Техасский холдем', '4 игрока'],
  'blackjack-21': [2, 'Блэкджек и Очко', 'Против дилера'],
  'thousand-1000': [3, 'Тысяча', '3 игрока'],
  klondike: [4, 'Косынка', '1 игрок'],
  'sto-odno-101': [5, 'Сто одно', '2 игрока'],
  'durak-perevodnoy': [6, 'Дурак переводной', '2 игрока'],
  'five-card-draw': [7, 'Дро-покер', '2 игрока'],
  baccarat: [8, 'Баккара', 'Пунто Банко'],
  'hi-lo': [9, 'Больше или меньше', '1 игрок'],
  hearts: [10, 'Черви', '4 игрока'],
  spades: [11, 'Пики', '4 игрока'],
  spider: [12, 'Паук', '1 игрок'],
  freecell: [13, 'Свободная ячейка', '1 игрок'],
  'pyramid-13': [14, 'Пирамида 13', '1 игрок'],
  'gin-rummy': [15, 'Джин-рамми', '2 игрока'],
  'war-pyanitsa': [16, 'Пьяница', '2 игрока'],
  'chests-sunduchki': [17, 'Сундучки', '2 игрока'],
};

export const gameName = (id: GameId) => covers[id][1];

export function coverImage(id: GameId) {
  const index = covers[id][0];
  return {
    backgroundImage: 'url(./v4/games-' + (index < 9 ? '1' : '2') + '.png)',
    backgroundPosition: index % 3 * 50 + '% ' + Math.floor(index % 9 / 3) * 50 + '%',
  };
}
