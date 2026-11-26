/** Every user-facing text of the client. The interface is Ukrainian only (НФВ-08). */
export const uk = {
  appName: 'Resonance',
  tagline: 'Ваша музика — з сервера і з диска, в одному плеєрі',
  loading: 'Завантаження…',

  serverUnavailable: 'Сервер недоступний',
  sessionExpired: 'Сеанс завершено. Увійдіть знову',
  unsupportedFormat: 'Формат файлу не підтримується або файл пошкоджено. Переходимо до наступного треку',
  connectionLost: "З'єднання з сервером втрачено. Відтворення призупинено",
  playlistChangedElsewhere: 'Плейлист було змінено в іншому місці. Показано актуальну версію, історію змін очищено',
  offlineEditBlocked: "Немає з'єднання з сервером. Плейлисти можна змінювати лише онлайн",

  auth: {
    loginTitle: 'Вхід',
    registerTitle: 'Реєстрація',
    email: 'Електронна пошта',
    password: 'Пароль',
    username: "Ім'я",
    serverUrl: 'Адреса сервера',
    login: 'Увійти',
    register: 'Зареєструватися',
    toRegister: 'Ще немає облікового запису? Зареєструватися',
    toLogin: 'Вже є обліковий запис? Увійти',
    workOffline: 'Працювати офлайн',
    offlineHint: 'Без сервера доступні локальні файли та еквалайзер',
    invalidCredentials: 'Невірний логін або пароль',
    emailTaken: 'Користувач з такою поштою вже існує',
    passwordTooShort: 'Пароль має містити щонайменше 8 символів'
  },

  nav: {
    home: 'Головна',
    search: 'Пошук',
    likes: 'Вподобане',
    history: 'Історія',
    local: 'Локальні файли',
    admin: 'Адміністрування',
    playlists: 'Плейлисти',
    logout: 'Вийти',
    signIn: 'Увійти',
    offlineBadge: 'Офлайн'
  },

  theme: {
    toDark: 'Темна тема',
    toLight: 'Світла тема'
  },

  close: 'Закрити',
  comingSoon: 'Розділ з’явиться незабаром',

  playlistCommands: {
    add: 'Додати треки',
    remove: 'Видалити треки',
    move: 'Перемістити трек',
    rename: 'Перейменувати плейлист',
    restore: 'Відновити початковий стан'
  },

  commands: {
    playPause: 'Відтворити / пауза',
    stop: 'Зупинити',
    next: 'Наступний трек',
    previous: 'Попередній трек',
    seekForward: 'Перемотати вперед на 10 с',
    seekBackward: 'Перемотати назад на 10 с',
    volumeUp: 'Гучніше',
    volumeDown: 'Тихіше',
    toggleShuffle: 'Перемішування',
    cycleRepeat: 'Режим повтору'
  }
} as const
