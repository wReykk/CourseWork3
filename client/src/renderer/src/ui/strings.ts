/** Every user-facing text of the client. The interface is Ukrainian only (НФВ-08). */
export const uk = {
  appName: 'Resonance',

  unsupportedFormat: 'Формат файлу не підтримується або файл пошкоджено. Переходимо до наступного треку',
  connectionLost: "З'єднання з сервером втрачено. Відтворення призупинено",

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
