import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Flag,
  Loader2,
  MapPin,
  Medal,
  Radio,
  Swords,
  TableProperties,
  Trophy,
  Users,
} from "lucide-react";
import { motion } from "framer-motion";
import { BracketMatch, Team, Tournament, TournamentBracketStage, TournamentMatch } from "../types";
import { formatDate, getTournamentById } from "../utils/storage";
import { playerProfilePath, teamProfilePath } from "../utils/profileLinks";
import { isFinishedFaceitMatch } from "../utils/profileData";
import AnimatedSection from "../components/AnimatedSection";

type DetailTab = "overview" | "matches" | "results" | "stats";

const tabLabels: Record<DetailTab, string> = {
  overview: "Главная",
  matches: "Матчи",
  results: "Результаты",
  stats: "Статистика",
};

const statusText: Record<Tournament["status"], string> = {
  active: "LIVE",
  upcoming: "СКОРО",
  completed: "ЗАВЕРШЕН",
};

const statusClass: Record<Tournament["status"], string> = {
  active: "bg-red-600 text-white",
  upcoming: "bg-blue-600 text-white",
  completed: "bg-gray-600 text-white",
};

const formatDateRange = (start?: string, end?: string) => {
  if (!start) return "Дата не указана";
  return end ? `${formatDate(start)} — ${formatDate(end)}` : formatDate(start);
};

const formatDateTime = (value?: string) => {
  if (!value) return "Не указано";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Не указано";

  const year = Number(
    new Intl.DateTimeFormat("ru-RU", { year: "numeric" }).format(parsed),
  );
  if (year < 2000 || year > 2100) return "Не указано";

  const date = parsed.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = parsed.toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return `${date} в ${time}`;
};

const formatDateTimeRange = (start?: string, end?: string) => {
  const startText = formatDateTime(start);
  const endText = formatDateTime(end);
  if (startText === "Не указано" && endText === "Не указано") return "Не указано";
  return `${startText} — ${endText}`;
};

const getDateHeading = (date?: string) => {
  if (!date) return "Дата не указана";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("ru-RU", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

const DEFAULT_CS2_MAP_POOL = [
  "Dust2",
  "Mirage",
  "Nuke",
  "Ancient",
  "Inferno",
  "Overpass",
  "Anubis",
];

const getVisibleMapPool = (tournament: Tournament) => {
  const maps = tournament.mapPool ?? [];
  return maps.length ? maps : DEFAULT_CS2_MAP_POOL;
};

const getDateKey = (match: TournamentMatch) => match.date || "no-date";

const groupByDate = (matches: TournamentMatch[]) =>
  matches.reduce<Record<string, TournamentMatch[]>>((acc, match) => {
    const key = getDateKey(match);
    acc[key] = acc[key] ? [...acc[key], match] : [match];
    return acc;
  }, {});


type DisplayBracketMatch = BracketMatch & {
  status?: TournamentMatch["status"];
  bracketStage: TournamentBracketStage;
  bracketLabel?: string;
};

const normalizeText = (value?: string | number) =>
  String(value ?? "").trim().toLowerCase();

const getMatchKey = (match: Partial<TournamentMatch | BracketMatch>) =>
  String((match as TournamentMatch).faceitMatchId || match.id || "");

const sameTeamName = (a?: string, b?: string) =>
  normalizeText(a).replace(/\s+/g, " ") === normalizeText(b).replace(/\s+/g, " ");

const sameMatchPair = (
  bracket: Pick<BracketMatch, "team1" | "team2">,
  match: Pick<TournamentMatch, "team1" | "team2">,
) =>
  (sameTeamName(bracket.team1, match.team1) &&
    sameTeamName(bracket.team2, match.team2)) ||
  (sameTeamName(bracket.team1, match.team2) &&
    sameTeamName(bracket.team2, match.team1));

const parseRoundNumber = (value?: string | number, fallback = 1) => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const text = String(value ?? "");
  const number = text.match(/\d+/)?.[0];
  return number ? Number(number) : fallback;
};

const formatHints = (tournament: Tournament, match?: Partial<TournamentMatch | BracketMatch>) =>
  [
    tournament.playoffsFormat,
    tournament.groupStageFormat,
    tournament.format,
    (match as TournamentMatch | undefined)?.bracketStage,
    (match as TournamentMatch | undefined)?.bracketLabel,
    (match as TournamentMatch | undefined)?.round,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const inferBracketStage = (
  tournament: Tournament,
  match?: Partial<TournamentMatch | BracketMatch>,
): TournamentBracketStage => {
  const explicit = normalizeText((match as TournamentMatch | undefined)?.bracketStage);
  if (["upper", "lower", "grand_final", "group", "swiss", "other"].includes(explicit)) {
    return explicit as TournamentBracketStage;
  }

  const text = formatHints(tournament, match);
  if (/grand|гранд/.test(text)) return "grand_final";
  if (/lower|loser|loss|лузер|нижн/.test(text)) return "lower";
  if (/swiss|швейцар/.test(text)) return "swiss";
  if (/round\s*robin|кругов|group|групп/.test(text)) return "group";
  if (/upper|winner|верхн|побед/.test(text)) return "upper";
  if (/double\s*elimination|double-elimination|после одного поражения|двойн/.test(text)) return "upper";
  if (/single\s*elimination|single-elimination|выбывание|playoff|плей/.test(text)) return "upper";
  return "other";
};

const getStageLabel = (stage: TournamentBracketStage, tournament: Tournament) => {
  const text = formatHints(tournament);
  if (stage === "upper") {
    return /double|после одного поражения|двойн/.test(text)
      ? "Верхняя сетка"
      : "Основная сетка";
  }
  if (stage === "lower") return "Сетка лузеров";
  if (stage === "grand_final") return "Гранд-финал";
  if (stage === "group") return "Группы / Round Robin";
  if (stage === "swiss") return "Swiss-раунды";
  return "Матчи сетки";
};

const getRoundLabel = (match: DisplayBracketMatch) =>
  match.bracketLabel ||
  (match.round === 999 ? "Финал" : undefined) ||
  ({ 1: "Раунд 1", 2: "Раунд 2", 3: "Раунд 3", 4: "Раунд 4", 5: "Раунд 5" }[
    match.round
  ] || `Раунд ${match.round}`);

const inferWinner = (match: Partial<TournamentMatch | BracketMatch>) => {
  const score1 = match.score1;
  const score2 = match.score2;
  if (typeof score1 !== "number" || typeof score2 !== "number" || score1 === score2) {
    return (match as BracketMatch).winner || (match as TournamentMatch).winner;
  }
  return score1 > score2 ? match.team1 : match.team2;
};

const findLiveMatchForBracket = (
  bracketMatch: BracketMatch,
  matches: TournamentMatch[],
) => {
  const bracketKey = getMatchKey(bracketMatch);
  return matches.find((match) => {
    const matchKey = getMatchKey(match);
    if (bracketKey && matchKey && bracketKey === matchKey) return true;
    if (!sameMatchPair(bracketMatch, match)) return false;
    const bracketRound = parseRoundNumber(bracketMatch.round);
    const matchRound = parseRoundNumber(match.bracketRound ?? match.round, bracketRound);
    return bracketRound === matchRound || normalizeText(match.round).includes(normalizeText(bracketMatch.round));
  });
};

const buildDisplayBracketMatches = (tournament: Tournament): DisplayBracketMatch[] => {
  const matches = tournament.matches ?? [];
  const manualBracket = tournament.bracket ?? [];
  const consumedMatchKeys = new Set<string>();

  const fromManual: DisplayBracketMatch[] = manualBracket.map((item, index) => {
    const linkedMatch = findLiveMatchForBracket(item, matches);
    if (linkedMatch) consumedMatchKeys.add(getMatchKey(linkedMatch));
    const merged = linkedMatch ? { ...item, ...linkedMatch, id: item.id } : item;
    return {
      ...item,
      score1: merged.score1,
      score2: merged.score2,
      winner: inferWinner(merged),
      status: (linkedMatch?.status ?? item.status) as TournamentMatch["status"] | undefined,
      bracketStage: inferBracketStage(tournament, linkedMatch ?? item),
      bracketLabel:
        (linkedMatch?.bracketLabel || linkedMatch?.round || item.bracketLabel) ??
        `Раунд ${item.round || index + 1}`,
      round: item.round || parseRoundNumber(linkedMatch?.bracketRound ?? linkedMatch?.round, index + 1),
      faceitMatchId: linkedMatch?.faceitMatchId || item.faceitMatchId,
      source: linkedMatch?.source || item.source,
    };
  });

  const hasManual = fromManual.length > 0;
  const fromMatches: DisplayBracketMatch[] = matches
    .filter((match) => {
      const key = getMatchKey(match);
      if (key && consumedMatchKeys.has(key)) return false;
      if (!hasManual) return true;
      return !manualBracket.some((bracket) => sameMatchPair(bracket, match));
    })
    .map((match, index) => {
      const stage = inferBracketStage(tournament, match);
      const round = match.bracketRound ?? parseRoundNumber(match.round, index + 1);
      return {
        id: match.faceitMatchId || match.id,
        faceitMatchId: match.faceitMatchId,
        source: match.source,
        round,
        team1: match.team1,
        team2: match.team2,
        score1: match.score1,
        score2: match.score2,
        winner: inferWinner(match),
        status: match.status,
        bracketStage: stage,
        bracketLabel: match.bracketLabel || match.round || getStageLabel(stage, tournament),
      };
    });

  return [...fromManual, ...fromMatches].filter((match) => match.team1 || match.team2);
};

const sortBracketMatches = (a: DisplayBracketMatch, b: DisplayBracketMatch) =>
  a.round - b.round || String(a.bracketLabel ?? "").localeCompare(String(b.bracketLabel ?? ""));

const canOpenTeamProfile = (
  teamName: string | undefined,
  tournament: Tournament,
): boolean =>
  Boolean(
    teamName &&
    (tournament.matches ?? []).some(
      (match) =>
        isFinishedFaceitMatch(match, tournament) &&
        (match.team1 === teamName || match.team2 === teamName),
    ),
  );

const TeamMark: React.FC<{
  team?: Team;
  name?: string;
  className?: string;
}> = ({ team, name, className = "w-8 h-8" }) => {
  const title = team?.name || name || "?";
  const logo = team?.logo;

  if (logo && (logo.startsWith("http") || logo.startsWith("data:"))) {
    return (
      <img
        src={logo}
        alt={title}
        className={`${className} rounded-full object-cover bg-white/10 ring-1 ring-white/10`}
      />
    );
  }

  if (logo) {
    return (
      <span
        className={`${className} rounded-full bg-white/10 flex items-center justify-center text-lg ring-1 ring-white/10`}
      >
        {logo}
      </span>
    );
  }

  return (
    <span
      className={`${className} rounded-full bg-white/10 flex items-center justify-center text-white/60 font-black ring-1 ring-white/10`}
    >
      {title.charAt(0).toUpperCase()}
    </span>
  );
};

const SectionCard: React.FC<{
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, icon, children, className = "" }) => (
  <AnimatedSection>
    <section
      className={`bg-[#202a34] border border-white/10 rounded-xl overflow-hidden ${className}`}
    >
      <div className="flex items-center gap-2 px-5 py-3 border-b border-white/10 bg-white/[0.03]">
        {icon && <span className="text-white/55">{icon}</span>}
        <h2 className="text-white/85 font-black tracking-wide">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  </AnimatedSection>
);

const EmptyBlock: React.FC<{ text: string }> = ({ text }) => (
  <div className="rounded-xl border border-dashed border-white/10 bg-black/20 px-5 py-8 text-center text-white/35 text-sm">
    {text}
  </div>
);

const MatchTeam: React.FC<{
  name: string;
  score?: number;
  winner?: boolean;
  team?: Team;
  canOpenProfile?: boolean;
}> = ({ name, score, winner, team, canOpenProfile }) => {
  const content = (
    <>
      <TeamMark team={team} name={name} className="w-6 h-6" />
      <span className="truncate font-semibold">{name || "TBD"}</span>
    </>
  );

  return (
    <div
      className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2 ${winner ? "bg-green-500/15 text-green-300" : "bg-black/25 text-white/75"}`}
    >
      {canOpenProfile ? (
        <Link
          to={teamProfilePath(team || name)}
          className="flex items-center gap-2 min-w-0 hover:text-white transition-colors"
        >
          {content}
        </Link>
      ) : (
        <div
          className="flex items-center gap-2 min-w-0"
          title="Профиль появится после первого завершённого FACEIT-матча"
        >
          {content}
        </div>
      )}
      <span className="font-black text-white">{score ?? "-"}</span>
    </div>
  );
};

const PublicMatchCard: React.FC<{
  match: TournamentMatch;
  tournament: Tournament;
  teams: Team[];
}> = ({ match, tournament, teams }) => {
  const team1 = teams.find((team) => team.name === match.team1);
  const team2 = teams.find((team) => team.name === match.team2);
  const team1Won =
    match.status === "finished" && (match.score1 ?? -1) > (match.score2 ?? -1);
  const team2Won =
    match.status === "finished" && (match.score2 ?? -1) > (match.score1 ?? -1);

  return (
    <div className="rounded-xl bg-[#2b3744] border border-white/5 p-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 text-white/45 text-xs uppercase tracking-wider">
          <Clock size={14} />
          <span>{match.time || "TBD"}</span>
          {match.format && (
            <span className="px-2 py-0.5 rounded bg-black/25">
              {match.format}
            </span>
          )}
        </div>
        <span
          className={`px-2 py-1 rounded-md text-[10px] font-black uppercase ${match.status === "live" ? "bg-red-600 text-white" : match.status === "finished" ? "bg-green-700 text-white" : "bg-white/10 text-white/60"}`}
        >
          {match.status === "live"
            ? "Live"
            : match.status === "finished"
              ? "Завершен"
              : "Скоро"}
        </span>
      </div>
      {match.round && (
        <p className="text-white/40 text-xs font-bold mb-3">{match.round}</p>
      )}
      <div className="space-y-2">
        <MatchTeam
          name={match.team1}
          score={match.score1}
          winner={team1Won}
          team={team1}
          canOpenProfile={canOpenTeamProfile(match.team1, tournament)}
        />
        <MatchTeam
          name={match.team2}
          score={match.score2}
          winner={team2Won}
          team={team2}
          canOpenProfile={canOpenTeamProfile(match.team2, tournament)}
        />
      </div>
    </div>
  );
};

const BracketCard: React.FC<{ match: DisplayBracketMatch; teams: Team[] }> = ({
  match,
  teams,
}) => {
  const team1 = teams.find((team) => team.name === match.team1);
  const team2 = teams.find((team) => team.name === match.team2);
  const winner = inferWinner(match);
  const winner1 = winner === match.team1;
  const winner2 = winner === match.team2;

  return (
    <div className="min-w-[210px] rounded-lg bg-[#2b3744] border border-white/10 p-2 shadow-lg">
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <span className="text-white/35 text-[10px] font-black uppercase truncate">
          {match.bracketLabel || getRoundLabel(match)}
        </span>
        {match.status && (
          <span
            className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
              match.status === "live"
                ? "bg-red-600 text-white"
                : match.status === "finished"
                  ? "bg-green-700 text-white"
                  : "bg-white/10 text-white/50"
            }`}
          >
            {match.status === "live"
              ? "Live"
              : match.status === "finished"
                ? "Done"
                : "Soon"}
          </span>
        )}
      </div>
      <MatchTeam
        name={match.team1}
        score={match.score1}
        winner={winner1}
        team={team1}
      />
      <div className="text-center text-white/25 text-[10px] font-black py-1">
        VS
      </div>
      <MatchTeam
        name={match.team2}
        score={match.score2}
        winner={winner2}
        team={team2}
      />
    </div>
  );
};

const BracketView: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const bracketMatches = buildDisplayBracketMatches(tournament);

  if (bracketMatches.length === 0) {
    return <EmptyBlock text="Турнирная сетка пока не добавлена." />;
  }

  const stageOrder: TournamentBracketStage[] = [
    "upper",
    "lower",
    "grand_final",
    "group",
    "swiss",
    "other",
  ];

  const stages = stageOrder
    .map((stage) => ({
      stage,
      matches: bracketMatches
        .filter((match) => match.bracketStage === stage)
        .sort(sortBracketMatches),
    }))
    .filter((section) => section.matches.length > 0);

  return (
    <div className="space-y-7">
      {stages.map(({ stage, matches }) => {
        const rounds = [...new Set(matches.map((match) => match.round))].sort(
          (a, b) => a - b,
        );

        return (
          <div key={stage}>
            <div className="flex items-center gap-2 mb-3">
              <h3 className="text-white/80 text-sm font-black uppercase tracking-wider">
                {getStageLabel(stage, tournament)}
              </h3>
              <span className="text-white/30 text-xs font-bold">
                {matches.length} матч(ей)
              </span>
              <span className="h-px flex-1 bg-white/10" />
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex min-w-max gap-5">
                {rounds.map((round) => {
                  const roundMatches = matches.filter(
                    (match) => match.round === round,
                  );
                  const label = getRoundLabel(roundMatches[0]);
                  return (
                    <div key={`${stage}-${round}`} className="min-w-[230px]">
                      <div className="text-white/45 text-sm font-black mb-3">
                        {label}
                      </div>
                      <div className="space-y-4">
                        {roundMatches.map((match) => (
                          <BracketCard
                            key={`${match.bracketStage}-${match.id}`}
                            match={match}
                            teams={tournament.teams ?? []}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const PrizeView: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const prizes =
    tournament.prizeDistribution && tournament.prizeDistribution.length > 0
      ? tournament.prizeDistribution
      : tournament.prizePool
        ? [
            {
              id: "total-prize",
              place: "Total prize pool",
              prize: tournament.prizePool,
            },
          ]
        : [];

  if (prizes.length === 0) {
    return <EmptyBlock text="Распределение призов пока не заполнено." />;
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {prizes.map((item, index) => (
        <div
          key={item.id}
          className={`${index < 2 ? "md:col-span-2" : ""} min-h-28 rounded-xl bg-[#1b242d] border border-white/5 flex flex-col items-center justify-center text-center p-4`}
        >
          <p className="text-white/75 font-black text-lg">{item.place}</p>
          <p className="text-white/45 mt-3 font-semibold">{item.prize}</p>
        </div>
      ))}
    </div>
  );
};

const TeamsView: React.FC<{ tournament: Tournament; teams: Team[] }> = ({
  tournament,
  teams,
}) => {
  if (teams.length === 0) {
    return <EmptyBlock text="Команды пока не добавлены." />;
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
      {teams.map((team, index) => {
        const canOpen = canOpenTeamProfile(team.name, tournament);
        const inner = (
          <>
            <span className="absolute top-0 left-0 px-2 py-0.5 rounded-br-lg bg-[#5b7996] text-white text-[10px] font-black">
              #{index + 1}
            </span>
            <TeamMark team={team} className="w-16 h-16" />
            <p className="text-white/85 font-black mt-3 line-clamp-2">
              {team.name}
            </p>
            <p className="text-white/35 text-xs mt-2">
              {canOpen
                ? "Профиль команды"
                : "Профиль после первого FACEIT-матча"}
            </p>
          </>
        );
        return canOpen ? (
          <Link
            key={team.id}
            to={teamProfilePath(team)}
            className="relative rounded-xl bg-[#263442] border border-white/5 p-4 min-h-36 flex flex-col items-center justify-center text-center hover:bg-[#314253] transition-colors"
          >
            {inner}
          </Link>
        ) : (
          <div
            key={team.id}
            className="relative rounded-xl bg-[#263442] border border-white/5 p-4 min-h-36 flex flex-col items-center justify-center text-center opacity-75"
          >
            {inner}
          </div>
        );
      })}
    </div>
  );
};

const FormatView: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const visibleMapPool = getVisibleMapPool(tournament);

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="space-y-5">
        <div>
          <h3 className="text-white/70 font-black mb-3">Formats</h3>
          <div className="overflow-hidden rounded-lg border border-white/10">
            <InfoRow
              label="Group stage"
              value={
                tournament.groupStageFormat || tournament.format || "Не указано"
              }
            />
            <InfoRow
              label="Playoffs"
              value={
                tournament.playoffsFormat ||
                "Single elimination / формат уточняется"
              }
            />
          </div>
        </div>

        {(tournament.relatedEvents ?? []).length > 0 && (
          <div>
            <h3 className="text-white/70 font-black mb-3">Related events</h3>
            <div className="overflow-hidden rounded-lg border border-white/10">
              {(tournament.relatedEvents ?? []).map((event) => (
                <InfoRow key={event} label="◆" value={event} />
              ))}
            </div>
          </div>
        )}

        <div>
          <h3 className="text-white/70 font-black mb-3">Event data</h3>
          <div className="overflow-hidden rounded-lg border border-white/10">
            <InfoRow
              label="Начало турнира"
              value={formatDateTime(
                tournament.tournamentStartAt || tournament.date,
              )}
            />
            <InfoRow
              label="Конец турнира"
              value={formatDateTime(
                tournament.tournamentEndAt || tournament.endDate,
              )}
            />
            <InfoRow
              label="Регистрация открытие/закрытие"
              value={formatDateTimeRange(
                tournament.registrationStart,
                tournament.registrationEnd,
              )}
            />
            <InfoRow
              label="Check-in открытие/закрытие"
              value={formatDateTimeRange(
                tournament.checkinStart,
                tournament.checkinEnd,
              )}
            />
            <InfoRow
              label="Teams"
              value={`${(tournament.teams ?? []).length || 0}`}
            />
            <InfoRow
              label="Total prize pool"
              value={tournament.prizePool || "Не указано"}
            />
            <InfoRow label="Location" value={tournament.location || "Online"} />
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-white/70 font-black mb-3">Map pool</h3>
        {visibleMapPool.length > 0 ? (
          <div className="rounded-lg border border-white/10 bg-black/15 p-3 space-y-2">
            {visibleMapPool.map((map, index) => (
              <div
                key={`${map}-${index}`}
                className="relative overflow-hidden rounded-md bg-[#334454] h-10 flex items-center justify-center"
              >
                <div className="absolute inset-0 opacity-30 bg-gradient-to-r from-purple-700 via-blue-700 to-orange-500" />
                <span className="relative text-white font-black drop-shadow">
                  {map}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyBlock text="Map pool пока не заполнен." />
        )}
      </div>
    </div>
  );
};

const InfoRow: React.FC<{ label: string; value?: string }> = ({
  label,
  value,
}) => (
  <div className="grid grid-cols-[140px_1fr] border-b last:border-b-0 border-white/10 bg-[#263442]">
    <div className="px-3 py-2.5 text-white/50 text-sm font-black">{label}</div>
    <div className="px-3 py-2.5 text-white/70 text-sm font-semibold">
      {value || "Не указано"}
    </div>
  </div>
);

const MatchesTab: React.FC<{
  tournament: Tournament;
  matches: TournamentMatch[];
  teams: Team[];
  fallbackBracket: BracketMatch[];
}> = ({ tournament, matches, teams, fallbackBracket }) => {
  const activeMatches = matches.filter((match) => match.status === "live");
  const upcomingMatches = matches.filter(
    (match) => match.status === "upcoming",
  );
  const grouped = groupByDate(upcomingMatches);
  const dates = Object.keys(grouped).sort();

  return (
    <div className="space-y-6">
      <SectionCard
        title="Live Counter-Strike matches"
        icon={<Radio size={18} />}
      >
        {activeMatches.length > 0 ? (
          <div className="grid gap-3">
            {activeMatches.map((match) => (
              <PublicMatchCard
                key={match.id}
                match={match}
                tournament={tournament}
                teams={teams}
              />
            ))}
          </div>
        ) : (
          <EmptyBlock text="Сейчас нет live-матчей." />
        )}
      </SectionCard>

      <SectionCard
        title="Upcoming Counter-Strike matches"
        icon={<Clock size={18} />}
      >
        {dates.length > 0 ? (
          <div className="space-y-6">
            {dates.map((date) => (
              <div key={date}>
                <h3 className="text-white/65 font-black mb-3 capitalize">
                  {getDateHeading(date)}
                </h3>
                <div className="grid gap-3">
                  {grouped[date].map((match) => (
                    <PublicMatchCard
                      key={match.id}
                      match={match}
                      tournament={tournament}
                      teams={teams}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : fallbackBracket.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-3">
            {fallbackBracket.map((match) => (
              <PublicMatchCard
                key={match.id}
                tournament={tournament}
                teams={teams}
                match={{
                  id: match.id,
                  date: "",
                  team1: match.team1,
                  team2: match.team2,
                  score1: match.score1,
                  score2: match.score2,
                  status: match.winner ? "finished" : "upcoming",
                  round: `Раунд ${match.round}`,
                }}
              />
            ))}
          </div>
        ) : (
          <EmptyBlock text="Матчи пока не добавлены." />
        )}
      </SectionCard>
    </div>
  );
};

const ResultsTab: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const finished = (tournament.matches ?? []).filter(
    (match) => match.status === "finished",
  );

  return (
    <div className="space-y-6">
      <SectionCard title="Результаты матчей" icon={<CheckCircle2 size={18} />}>
        {finished.length > 0 ? (
          <div className="grid md:grid-cols-2 gap-3">
            {finished.map((match) => (
              <PublicMatchCard
                key={match.id}
                match={match}
                tournament={tournament}
                teams={tournament.teams ?? []}
              />
            ))}
          </div>
        ) : (tournament.bracket ?? []).some((match) => match.winner) ? (
          <div className="grid md:grid-cols-2 gap-3">
            {(tournament.bracket ?? [])
              .filter((match) => match.winner)
              .map((match) => (
                <PublicMatchCard
                  key={match.id}
                  tournament={tournament}
                  teams={tournament.teams ?? []}
                  match={{
                    id: match.id,
                    date: "",
                    team1: match.team1,
                    team2: match.team2,
                    score1: match.score1,
                    score2: match.score2,
                    status: "finished",
                    round: `Раунд ${match.round}`,
                  }}
                />
              ))}
          </div>
        ) : (
          <EmptyBlock text="Результаты пока не добавлены." />
        )}
      </SectionCard>

      <SectionCard
        title="Групповая таблица"
        icon={<TableProperties size={18} />}
      >
        <GroupTableView tournament={tournament} />
      </SectionCard>
    </div>
  );
};

const GroupTableView: React.FC<{ tournament: Tournament }> = ({
  tournament,
}) => {
  const table = [...(tournament.groupTable ?? [])].sort(
    (a, b) => (b.wins ?? 0) - (a.wins ?? 0),
  );

  if (table.length === 0) {
    return <EmptyBlock text="Групповая таблица пока не заполнена." />;
  }

  return (
    <div className="space-y-2">
      {table.map((entry, index) => {
        const team = (tournament.teams ?? []).find(
          (item) => item.name === entry.team,
        );
        return (
          <div
            key={entry.id}
            className="grid grid-cols-[40px_1fr_auto] items-center gap-3 rounded-lg bg-[#263442] border border-white/5 px-3 py-2"
          >
            <span className="text-white/45 font-black">#{index + 1}</span>
            <div className="flex items-center gap-2 min-w-0">
              <TeamMark team={team} name={entry.team} className="w-8 h-8" />
              <span className="text-white/80 font-bold truncate">
                {entry.team}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm font-black">
              <span className="text-green-400">{entry.wins ?? 0}</span>
              <span className="text-white/20">/</span>
              <span className="text-red-400">{entry.losses ?? 0}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const StatsTab: React.FC<{ tournament: Tournament }> = ({ tournament }) => {
  const players = [...(tournament.playerRatings ?? [])].sort(
    (a, b) => b.score - a.score,
  );
  const topTeams = [...(tournament.groupTable ?? [])].sort(
    (a, b) => (b.wins ?? 0) - (a.wins ?? 0),
  );

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <SectionCard title="Top players" icon={<BarChart3 size={18} />}>
        {players.length > 0 ? (
          <div className="space-y-2">
            {players.map((player, index) => (
              <div
                key={player.id}
                className="grid grid-cols-[32px_1fr_auto] items-center gap-3 rounded-lg bg-[#263442] border border-white/5 px-3 py-2"
              >
                <span className="text-white/45 font-black">#{index + 1}</span>
                <div className="min-w-0">
                  <Link
                    to={playerProfilePath({
                      id: player.id,
                      nickname: player.name,
                    })}
                    className="text-white/85 font-bold truncate hover:text-white block transition-colors"
                  >
                    {player.name}
                  </Link>
                  <Link
                    to={teamProfilePath(player.team)}
                    className="text-white/35 text-xs truncate hover:text-white/70 block transition-colors"
                  >
                    {player.team}
                  </Link>
                </div>
                <span className="text-white font-black">{player.score}</span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyBlock text="Статистика игроков пока не добавлена." />
        )}
      </SectionCard>

      <SectionCard title="Top teams" icon={<Users size={18} />}>
        {topTeams.length > 0 ? (
          <GroupTableView tournament={tournament} />
        ) : (
          <TeamsView
            tournament={tournament}
            teams={(tournament.teams ?? []).slice(0, 8)}
          />
        )}
      </SectionCard>
    </div>
  );
};

const TournamentDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    const loadTournament = async (silent = false) => {
      if (!id) {
        if (!silent) setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
        setError(null);
      }

      const item = await getTournamentById(id);
      if (cancelled) return;

      if (item) {
        setTournament(item);
        setLastUpdatedAt(new Date().toISOString());
        setError(null);
      } else if (!silent) {
        setError("Турнир не найден");
      }

      if (!silent) setLoading(false);
    };

    loadTournament(false);

    // Live scores are updated by Supabase/Edge Function in the DB.
    // The public page polls the tournament row so the bracket and Matches tab
    // use the same fresh score source without a manual refresh.
    timer = setInterval(() => {
      if (document.visibilityState === "visible") loadTournament(true);
    }, 15000);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [id]);

  const tabs = useMemo(
    () => ["overview", "matches", "results", "stats"] as DetailTab[],
    [],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-black pt-28 flex items-center justify-center">
        <div className="text-center">
          <Loader2
            size={40}
            className="animate-spin text-white/50 mb-4 mx-auto"
          />
          <p className="text-white/50">Загрузка турнира...</p>
        </div>
      </div>
    );
  }

  if (error || !tournament) {
    return (
      <div className="min-h-screen bg-black pt-28 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-white mb-4">
            Турнир не найден
          </h1>
          <Link to="/tournaments" className="text-white/70 hover:text-white">
            ← Вернуться к турнирам
          </Link>
        </div>
      </div>
    );
  }

  const teams = tournament.teams ?? [];

  return (
    <div className="min-h-screen bg-[#151b20] pt-24 lg:pt-28 pb-12">
      <div className="site-shell">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <Link
            to="/tournaments"
            className="inline-flex items-center gap-2 text-white/45 hover:text-white transition-colors text-sm font-semibold"
          >
            <ArrowLeft size={17} /> Все турниры
          </Link>
          {lastUpdatedAt && (
            <div className="inline-flex items-center gap-2 text-white/35 text-xs font-semibold">
              <Radio size={13} className="text-red-400" />
              Live sync: {new Date(lastUpdatedAt).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-xl border border-white/10 bg-[#202a34] shadow-2xl shadow-black/30">
          <div className="relative h-44 md:h-56 bg-black overflow-hidden">
            {tournament.banner ? (
              <img
                src={tournament.banner}
                alt={tournament.title}
                className="absolute inset-0 w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-purple-950 via-slate-900 to-black" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20" />
            <span
              className={`absolute top-4 right-4 px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider ${statusClass[tournament.status]}`}
            >
              {statusText[tournament.status]}
            </span>
            <div className="absolute inset-x-0 bottom-0 p-5 md:p-7 text-center">
              {tournament.game && (
                <p className="text-white/70 text-xs font-black tracking-[0.4em] uppercase mb-2">
                  {tournament.game}
                </p>
              )}
              <h1 className="text-2xl md:text-4xl font-black text-white tracking-tight drop-shadow-lg">
                {tournament.title}
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 bg-[#2b3744] border-t border-white/10">
            <TopInfo
              icon={<Calendar size={15} />}
              label="Date"
              value={formatDateRange(tournament.date, tournament.endDate)}
            />
            <TopInfo
              icon={<Trophy size={15} />}
              label="Prize pool"
              value={tournament.prizePool || "TBD"}
            />
            <TopInfo
              icon={<Users size={15} />}
              label="Teams"
              value={`${teams.length || "TBD"}`}
            />
            <TopInfo
              icon={<MapPin size={15} />}
              label="Location"
              value={tournament.location || "Online"}
            />
          </div>

          <div className="grid grid-cols-4 bg-[#151b20] border-t border-white/10">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-4 text-sm md:text-base font-black border-r last:border-r-0 border-white/10 transition-colors ${activeTab === tab ? "bg-[#202a34] text-white" : "text-white/55 hover:text-white hover:bg-white/[0.03]"}`}
              >
                {tabLabels[tab]}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {activeTab === "overview" && (
            <>
              <SectionCard title="Brackets" icon={<Swords size={18} />}>
                <BracketView tournament={tournament} />
              </SectionCard>

              <SectionCard
                title="Prize distribution"
                icon={<Medal size={18} />}
              >
                <PrizeView tournament={tournament} />
              </SectionCard>

              <SectionCard title="Teams attending" icon={<Users size={18} />}>
                <TeamsView tournament={tournament} teams={teams} />
              </SectionCard>

              <SectionCard
                title="Format and event data"
                icon={<Flag size={18} />}
              >
                <FormatView tournament={tournament} />
              </SectionCard>
            </>
          )}

          {activeTab === "matches" && (
            <MatchesTab
              tournament={tournament}
              matches={tournament.matches ?? []}
              teams={teams}
              fallbackBracket={tournament.bracket ?? []}
            />
          )}

          {activeTab === "results" && <ResultsTab tournament={tournament} />}

          {activeTab === "stats" && <StatsTab tournament={tournament} />}
        </div>
      </div>
    </div>
  );
};

const TopInfo: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ icon, label, value }) => (
  <div className="px-4 py-4 border-r last:border-r-0 border-white/10 min-w-0">
    <div className="flex items-center gap-1.5 text-white/35 text-xs font-black uppercase tracking-wider mb-1">
      {icon}
      {label}
    </div>
    <div className="text-white/75 text-sm font-black truncate">{value}</div>
  </div>
);

export default TournamentDetail;
