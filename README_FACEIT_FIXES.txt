Что исправлено в этой версии:

1. Турнирная сетка теперь строится не только из ручного поля bracket, но и из FACEIT/matches.
   Если FACEIT или синхронизация отдаёт матчи, сайт сам раскладывает их по секциям:
   - основная / верхняя сетка;
   - сетка лузеров;
   - гранд-финал;
   - Swiss-раунды;
   - группы / Round Robin.

2. Счёт в сетке и во вкладке «Матчи» теперь берётся из одного источника — tournament.matches.
   Если у матча меняется score/status, обновятся сразу обе вкладки.

3. Публичная страница турнира сама перечитывает турнир каждые 15 секунд.
   Поэтому live-счёт появится без ручного обновления страницы, если Supabase/Edge Function уже обновили данные.

4. Edge Function sync-faceit теперь:
   - читает счёт из results, detailed_results, score/scores и summary;
   - подтягивает больше 100 матчей через pagination;
   - сохраняет bracketStage / bracketRound / bracketLabel для upper/lower/grand final/swiss/group;
   - автоматически собирает bracket из FACEIT matches;
   - нормализует winner в название команды, чтобы победитель подсвечивался в сетке.

5. Рейтинг игроков остаётся честным: игрок появляется в рейтинге только после finished FACEIT-матча,
   когда FACEIT отдаёт match stats. После этого sync-faceit создаёт/обновляет профиль игрока,
   FACEIT Elo/level и tournament rating.

Что делать после загрузки проекта на сервер:

1. Установить зависимости и собрать проект:
   npm install
   npm run build

2. Задеплоить Edge Function:
   supabase functions deploy sync-faceit --no-verify-jwt

3. Проверить, что в Supabase Secrets есть:
   FACEIT_API_KEY
   SUPABASE_SERVICE_ROLE_KEY
   FACEIT_ORGANIZER_ID, если нужно авто-добавление турниров организатора
   SYNC_FACEIT_SECRET, если cron вызывает функцию с защитой

4. Запустить sync вручную один раз:
   POST https://<project>.functions.supabase.co/sync-faceit
   body: {}

   Для одного турнира:
   body: { "tournamentId": "FACEIT_TOURNAMENT_ID" }

5. Если нужна автоматическая синхронизация live-счёта, выполнить database/auto_sync_faceit_cron.sql
   и заменить REPLACE_WITH_SYNC_FACEIT_SECRET на свой SYNC_FACEIT_SECRET.
