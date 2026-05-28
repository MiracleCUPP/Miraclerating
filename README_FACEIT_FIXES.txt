Что исправлено:
1. Убраны строки Invite date, VRS date, VRS weight, Player share, Event type из публичной страницы турнира.
2. Исправлен парсинг дат FACEIT: секунды и миллисекунды больше не превращаются в 1970 или 58374 год.
3. Дата начала и окончания берётся из FACEIT detail / organizer list и перезаписывает старые сломанные значения при синке.
4. Map pool читается заранее из FACEIT detail/settings/voting/map fields, если FACEIT отдаёт эти поля до начала турнира.
5. Playoffs format заполняется сразу, по умолчанию Single elimination.
6. Между рекламными блоками в правой колонке увеличено расстояние.
7. Добавлен SQL файл database/auto_sync_faceit_cron.sql для автосинхронизации каждую минуту.

После распаковки:
1. supabase functions deploy sync-faceit --no-verify-jwt
2. Запусти вручную один раз:
   iwr -UseBasicParsing -Method POST https://eubwpzbcfhippybvzskk.supabase.co/functions/v1/sync-faceit
3. Чтобы турниры добавлялись сами, открой Supabase SQL Editor и выполни database/auto_sync_faceit_cron.sql
