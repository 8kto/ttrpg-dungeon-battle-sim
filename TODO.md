- Иммунитеты (нежить к яду и т.п.)
- use Dice lib (ttrpg-lib-dice) where possible

## Share
- В браузерах без deflate-raw (до Chrome 103, Firefox 113, Safari 16.4) Share показывает «Could not draw the scroll», и скачать PNG там тоже нельзя.
- Если копирование ссылки не удалось, видна только ошибка в консоли.
- Для прогона из одной битвы на свитке написано «1 battles».
- Размер распаковки ссылки не ограничен: специально собранная ссылка может подвесить вкладку.
- Формулы процентов повторяются в ScrollSummaryBuilder и SummaryFormatter.
- Настоящий путь сжатия через CompressionStream в тестах не проверен, только замена на zlib.
- document.createElement('canvas') вместо el(). Размеры свитка в SCSS заданы числами, а не переменными.
