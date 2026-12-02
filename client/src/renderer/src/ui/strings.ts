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

  tracks: {
    number: '№',
    title: 'Назва',
    album: 'Альбом',
    format: 'Формат',
    duration: 'Тривалість',
    play: 'Відтворити',
    playNext: 'Відтворити наступним',
    addToQueue: 'Додати в чергу',
    addToPlaylist: 'Додати до плейлиста',
    like: 'Вподобати',
    unlike: 'Прибрати з вподобаних',
    fileInfo: 'Відомості про файл',
    codec: 'Кодек',
    bitrate: 'Бітрейт',
    sampleRate: 'Частота дискретизації',
    size: 'Розмір',
    path: 'Шлях',
    unknown: 'невідомо',
    empty: 'Тут поки порожньо'
  },

  catalog: {
    tracks: 'Треки',
    albums: 'Альбоми',
    artists: 'Виконавці',
    allGenres: 'Усі жанри',
    loadMore: 'Показати ще',
    playAll: 'Відтворити все',
    topTracks: 'Популярні треки',
    year: 'Рік',
    searchPlaceholder: 'Назва треку, виконавець або альбом',
    searchHint: 'Введіть щонайменше 2 символи',
    nothingFound: 'Нічого не знайдено',
    emptyCatalog: 'Каталог порожній. Адміністратор може завантажити треки в розділі «Адміністрування»'
  },

  library: {
    likesEmpty: 'Ви ще нічого не вподобали. Натисніть ♡ біля треку',
    historyEmpty: 'Історія порожня: тут з’являться прослухані треки',
    playedAt: 'Прослухано',
    addFiles: 'Додати файли',
    addFolder: 'Додати папку',
    rescan: 'Оновити',
    dropHint: 'Перетягніть сюди аудіофайли або папки',
    localEmpty: 'Додайте файли або папку з музикою з цього комп’ютера',
    skipped: (count: number, names: string) => `Пропущено ${count} файл(ів): ${names}`,
    added: (count: number) => `Додано треків: ${count}`
  },

  playlists: {
    newPlaylist: 'Новий плейлист',
    importM3u: 'Імпорт M3U',
    exportM3u: 'Експорт M3U',
    title: 'Назва',
    description: 'Опис',
    titleHint: 'Можна залишити порожньою — назва з’явиться автоматично',
    create: 'Створити',
    cancel: 'Скасувати',
    play: 'Відтворити',
    undo: 'Скасувати дію',
    redo: 'Повторити дію',
    remove: 'Видалити плейлист',
    removeTrack: 'Прибрати з плейлиста',
    confirmRemove: (title: string) => `Видалити плейлист «${title}»? Цю дію не можна скасувати`,
    removed: (title: string) => `Плейлист «${title}» видалено`,
    added: (title: string) => `Додано до «${title}»`,
    imported: (title: string, count: number) => `Створено плейлист «${title}», треків: ${count}`,
    importSkipped: (names: string) => `Не знайдено в каталозі: ${names}`,
    exported: 'Плейлист збережено у файл',
    empty: 'Плейлист порожній. Додайте треки через контекстне меню в каталозі',
    tracksCount: (n: number) => `Треків: ${n}`,
    dragHint: 'Перетягуйте рядки, щоб змінити порядок; Delete прибирає виділені'
  },

  player: {
    play: 'Відтворити',
    pause: 'Пауза',
    seek: 'Позиція відтворення',
    volume: 'Гучність',
    queue: 'Черга',
    equalizer: 'Еквалайзер',
    nothingPlaying: 'Оберіть трек, щоб почати',
    nowPlaying: 'Зараз грає',
    upNext: 'Далі в черзі',
    fromList: 'Далі зі списку',
    queueEmpty: 'Черга порожня',
    repeat: {
      OFF: 'Повтор вимкнено',
      ALL: 'Повторювати список',
      ONE: 'Повторювати трек'
    }
  },

  equalizer: {
    title: 'Еквалайзер',
    preamp: 'Підсилення',
    enabled: 'Увімкнено',
    presets: 'Пресети',
    builtIn: 'вбудований',
    saveAs: 'Зберегти як пресет',
    presetName: 'Назва пресета',
    save: 'Зберегти',
    rename: 'Перейменувати',
    renamePreset: 'Перейменувати пресет',
    deletePreset: 'Видалити пресет',
    apply: 'Застосувати',
    cancel: 'Скасувати',
    saved: (name: string) => `Пресет «${name}» збережено`,
    offlinePresets: 'Немає зʼєднання: показано збережені пресети'
  },

  admin: {
    upload: 'Завантаження',
    users: 'Користувачі',
    stats: 'Формати',
    catalog: 'Редагування каталогу',
    chooseFiles: 'Обрати аудіофайли',
    dropFiles: 'або перетягніть файли сюди. Формат визначається за вмістом файлу',
    uploading: 'Завантаження на сервер…',
    imported: (n: number) => `Додано треків: ${n}`,
    skipped: (names: string) => `Пропущено (не аудіо або пошкоджені): ${names}`,
    username: "Ім'я",
    email: 'Пошта',
    role: 'Роль',
    registered: 'Зареєстровано',
    status: 'Стан',
    active: 'Активний',
    blockedState: 'Заблоковано',
    block: 'Заблокувати',
    unblock: 'Розблокувати',
    roles: { ADMIN: 'Адміністратор', LISTENER: 'Слухач' },
    format: 'Формат',
    count: 'Файлів',
    volume: 'Обсяг',
    lossless: 'Без втрат (FLAC, WAV)',
    lossy: 'Зі стисненням (MP3, OGG, OPUS, AAC)',
    edit: 'Редагувати',
    deleteTrack: 'Видалити трек',
    confirmDelete: (title: string) => `Видалити «${title}» з каталогу разом з файлом? Трек зникне з усіх плейлистів`,
    trackDeleted: 'Трек видалено',
    trackSaved: 'Зміни збережено',
    editTrack: 'Редагування треку',
    title: 'Назва',
    trackNumber: 'Номер у альбомі',
    artists: 'Виконавці (через кому, перший — основний)',
    genres: 'Жанри (через кому)',
    save: 'Зберегти',
    cancel: 'Скасувати'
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
