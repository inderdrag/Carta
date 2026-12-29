import type { DeckPreset, Suit } from './cards';

export type GameId =
  // I. Русская и классическая школа
  | 'durak-podkidnoy'
  | 'durak-perevodnoy'
  | 'war-pyanitsa'
  | 'chests-sunduchki'
  // II. Казино и Покер на ставки
  | 'blackjack-21'
  | 'texas-holdem'
  | 'five-card-draw'
  | 'baccarat'
  | 'hi-lo'
  // III. Взяточные игры с мастями и марьяжами
  | 'thousand-1000'
  | 'hearts'
  | 'spades'
  // IV. Пасьянсы
  | 'klondike'
  | 'spider'
  | 'freecell'
  | 'pyramid-13'
  // V. Сброс и Комбинации
  | 'sto-odno-101'
  | 'gin-rummy';

export type GameCategory = 'russian' | 'casino' | 'tricks' | 'solitaire' | 'rummy';

export interface GameSpec {
  id: GameId;
  title: string;
  subtitle: string;
  category: GameCategory;
  deckPreset: DeckPreset;
  playersLabel: string;
  stakesLabel: string;
  accentSuit: Suit;
  featured?: boolean;
}

export interface GameTableProps {
  gameId: GameId;
  onOpenWallet: () => void;
}

export const GAME_CATEGORIES: { id: GameCategory | 'all'; title: string; description: string }[] = [
  { id: 'all', title: 'Все залы (18)', description: 'Полное собрание классических карточных игр' },
  { id: 'russian', title: 'Русская классика', description: 'Атака, защита, перевод козырей и охота за четвёрками' },
  { id: 'casino', title: 'Казино и Покер', description: 'Блэкджек, Очко 21, Техасский Холдем, Дро-Покер и Баккара' },
  { id: 'tricks', title: 'Взятки и Марьяжи', description: 'Тысяча с Королём и Дамой, Черви с Пиковой Дамой и Пики' },
  { id: 'solitaire', title: 'Пасьянсы', description: 'Косынка, Паук на 1–4 масти, Свободная ячейка и Пирамида' },
  { id: 'rummy', title: 'Сброс и Рамми', description: 'Сто одно с заказом масти Дамой и классический Джин Рамми' },
];

export const GAMES_CATALOG: GameSpec[] = [
  {
    id: 'durak-podkidnoy',
    title: 'Дурак Подкидной',
    subtitle: 'Главная карточная классика на 36 карт с открытым козырем под колодой',
    category: 'russian',
    deckPreset: '36',
    playersLabel: '1 на 1 с ИИ',
    stakesLabel: 'Партия на банк',
    accentSuit: 'spades',
    featured: true,
  },
  {
    id: 'durak-perevodnoy',
    title: 'Дурак Переводной',
    subtitle: 'Тактический вариант с правом перевести атаку картой того же достоинства',
    category: 'russian',
    deckPreset: '36',
    playersLabel: '1 на 1 с ИИ',
    stakesLabel: 'Партия на банк',
    accentSuit: 'hearts',
  },
  {
    id: 'blackjack-21',
    title: 'Блэкджек 21 и Русское Очко',
    subtitle: 'Европейский стол 3:2 со Сплитом и Удвоением + режим «Русское Очко» (36 карт)',
    category: 'casino',
    deckPreset: '52',
    playersLabel: 'Против крупье',
    stakesLabel: 'Фишки / ₽ / $',
    accentSuit: 'spades',
    featured: true,
  },
  {
    id: 'texas-holdem',
    title: 'Техасский Холдем Покер',
    subtitle: 'Покерный стол на 4 игроков: префлоп, флоп, тёрн, ривер и блеф',
    category: 'casino',
    deckPreset: '52',
    playersLabel: '4 игрока за столом',
    stakesLabel: 'Кэш-банк / Ва-банк',
    accentSuit: 'diamonds',
    featured: true,
  },
  {
    id: 'thousand-1000',
    title: 'Русская Тысяча (1000)',
    subtitle: 'Торги за прикуп и козырные марьяжи Король + Дама (40, 60, 80 и 100 очков)',
    category: 'tricks',
    deckPreset: '24',
    playersLabel: '3 игрока',
    stakesLabel: 'Гонка до 1000',
    accentSuit: 'hearts',
    featured: true,
  },
  {
    id: 'five-card-draw',
    title: 'Пятикарточный Дро-Покер',
    subtitle: 'Классический клубный покер с обменом от 0 до 5 карт и повышением ставок',
    category: 'casino',
    deckPreset: '52',
    playersLabel: 'Дуэль с профи',
    stakesLabel: 'Анте + Рейз',
    accentSuit: 'clubs',
  },
  {
    id: 'baccarat',
    title: 'Баккара Пунто Банко',
    subtitle: 'Аристократический салон Монте-Карло: ставки на Игрока, Банкира, Ничью и Пары',
    category: 'casino',
    deckPreset: '52',
    playersLabel: 'Салон Пунто Банко',
    stakesLabel: '1:1 • Ничья 8:1 • Пара 11:1',
    accentSuit: 'hearts',
  },
  {
    id: 'hi-lo',
    title: 'Больше — Меньше (Hi-Lo)',
    subtitle: 'Серия прогнозов ранга, цвета или масти с растущим множителем и мгновенным кэшаутом',
    category: 'casino',
    deckPreset: '52',
    playersLabel: 'Соло на коэффициенты',
    stakesLabel: 'Множитель ×1.2 – ×15',
    accentSuit: 'diamonds',
  },
  {
    id: 'hearts',
    title: 'Черви (Пиковая Дама)',
    subtitle: 'Взяточная игра на 4 человек: избегайте червей и коварной Дамы Пик — или соберите Луну',
    category: 'tricks',
    deckPreset: '52',
    playersLabel: '4 игрока',
    stakesLabel: 'Штрафные очки / Банк',
    accentSuit: 'spades',
  },
  {
    id: 'spades',
    title: 'Козырные Пики (Spades)',
    subtitle: 'Выберите контракт на взятки до начала кона, где Пики всегда старший козырь',
    category: 'tricks',
    deckPreset: '52',
    playersLabel: '4 игрока',
    stakesLabel: 'Контракт на взятки',
    accentSuit: 'spades',
  },
  {
    id: 'klondike',
    title: 'Пасьянс Косынка',
    subtitle: 'Безупречная классика Klondike с выбором сдачи по 1 или 3 карты, отменой хода и автосбором',
    category: 'solitaire',
    deckPreset: '52',
    playersLabel: '1 игрок',
    stakesLabel: 'Призовой бонус за сбор',
    accentSuit: 'hearts',
  },
  {
    id: 'spider',
    title: 'Пасьянс Паук (1, 2 или 4 масти)',
    subtitle: 'Десять колонок из двух колод: собирайте полные свиты от Короля до Туза одной масти',
    category: 'solitaire',
    deckPreset: '52',
    playersLabel: '1 игрок (104 карты)',
    stakesLabel: '3 уровня сложности мастей',
    accentSuit: 'clubs',
  },
  {
    id: 'freecell',
    title: 'Свободная Ячейка (FreeCell)',
    subtitle: 'Интеллектуальный пасьянс, где все карты открыты с первой секунды и почти каждый расклад решаем',
    category: 'solitaire',
    deckPreset: '52',
    playersLabel: '1 игрок',
    stakesLabel: 'Чистая стратегия',
    accentSuit: 'diamonds',
  },
  {
    id: 'pyramid-13',
    title: 'Пирамида 13 (Туз–Король)',
    subtitle: 'Разберите 28-карточную пирамиду фараона, соединяя открытые пары карт в сумму 13',
    category: 'solitaire',
    deckPreset: '52',
    playersLabel: '1 игрок',
    stakesLabel: 'Быстрый пасьянс',
    accentSuit: 'diamonds',
  },
  {
    id: 'sto-odno-101',
    title: 'Сто одно (101 / Чешский Дурак)',
    subtitle: 'Динамичная игра на сброс: Туз пропускает ход, 6 и 7 заставляют брать, а Дама заказывает любую масть!',
    category: 'rummy',
    deckPreset: '36',
    playersLabel: 'Против ИИ',
    stakesLabel: 'Партия на банк',
    accentSuit: 'clubs',
  },
  {
    id: 'gin-rummy',
    title: 'Джин Рамми (Gin Rummy)',
    subtitle: 'Собирайте сеты (три Дамы, четыре Короля) и одномастные стриты, объявляя Стук или чистый Джин',
    category: 'rummy',
    deckPreset: '52',
    playersLabel: 'Дуэль на 10 карт',
    stakesLabel: 'Комбинационный банк',
    accentSuit: 'hearts',
  },
  {
    id: 'war-pyanitsa',
    title: 'Пьяница (Карточная Война)',
    subtitle: 'Азартная битва старшинства карт со «Спором» при равенстве рангов и правилом шестёрки над Тузом',
    category: 'russian',
    deckPreset: '36',
    playersLabel: 'Дуэль колод',
    stakesLabel: 'Быстрый матч',
    accentSuit: 'clubs',
  },
  {
    id: 'chests-sunduchki',
    title: 'Сундучки (Охота за каре)',
    subtitle: 'Угадывайте ранги на руке соперника («Есть ли у вас Короли?») и собирайте полные сундучки по 4 карты',
    category: 'russian',
    deckPreset: '36',
    playersLabel: 'Интеллект и память',
    stakesLabel: 'За каждый сундучок',
    accentSuit: 'diamonds',
  },
];
