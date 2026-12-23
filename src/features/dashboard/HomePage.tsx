import {
  Check,
  ChartNoAxesColumn,
  ListChecks,
  History,
  ChevronRight,
  Plus,
  ArrowUpRight,
  Square,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAppData } from "../../app/AppDataProvider";
import { SessionForm, stopRunningSession } from "../../components/ui/Forms";
import { Empty, Modal } from "../../components/ui/Modal";
import {
  compareSessionsNewestFirst,
  financialSummary,
  financeMetricTone,
} from "../../lib/finance";
import { euro, minutesLabel } from "../../lib/format";
import {
  completion,
  habitScheduled,
  logicalDayKey,
  addDays,
} from "../../lib/habits";
import type { WorkSession } from "../../types/domain";
import { SessionDetailsModal } from "../freelance/SessionDetailsModal";

import { Stopwatch } from "./Stopwatch";
import "./home.css";

export function HomePage() {
  const data = useAppData();
  const [sessionForm, setSessionForm] = useState(false);
  const [selected, setSelected] = useState<WorkSession | null>(null);
  const [activityDay, setActivityDay] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const day = logicalDayKey(
    new Date(now),
    Number(data.settings?.day_rollover_hour ?? 5),
  );
  const habitSummary = completion(data.habits, data.habitEntries, day);
  const todayHabits = data.habits.filter(
    (habit) => !habit.archived_at && habitScheduled(habit, day),
  );
  const active = data.sessions.find((item) => item.is_running);
  const month = day.slice(0, 7);
  const finances = financialSummary(
    data.sessions.filter((item) => item.session_date.startsWith(month)),
    data.allocations,
  );
  const elapsed = active?.started_at
    ? Math.max(
        0,
        Math.round((now - new Date(active.started_at).getTime()) / 60_000),
      )
    : 0;
  const recent = data.sessions
    .filter((item) => !item.is_running)
    .slice()
    .sort(compareSessionsNewestFirst)
    .slice(0, 5);
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(day, i - 6);
    const items = data.sessions.filter(
      (x) => x.session_date === key && !x.is_running,
    );
    return {
      key,
      count: items.length,
      minutes: items.reduce((n, x) => n + Number(x.duration_minutes ?? 0), 0),
    };
  });
  const selectedActivity = week.find((item) => item.key === activityDay) ?? week[6];
  const max = Math.max(1, ...week.map((d) => d.minutes));
  const ratio = finances.valued
    ? Math.min(100, Math.max(0, (100 * finances.received) / finances.valued))
    : 0;
  const total = week.reduce((n, d) => n + d.minutes, 0);
  const short = (key: string, format: Intl.DateTimeFormatOptions) =>
    new Date(key + "T12:00").toLocaleDateString("fr-FR", format);
  return (
    <section className="page cockpit">
      <header className="mast">
        <h1>
          Aujourd’hui<span>.</span>
        </h1>
        {active ? (
          <div className="active-session">
            <b>
              {data.clients.find((x) => x.id === active.client_id)?.name} ·{" "}
              {minutesLabel(elapsed)}
            </b>
            <span>
              {data.projects.find((x) => x.id === active.project_id)?.name ||
                "Sans mission"}{" "}
              · {active.public_description}
            </span>
            <button
              className="button brick"
              onClick={() =>
                void stopRunningSession(
                  active,
                  data.update,
                  data.sessions,
                  data.settings?.commission_cap == null
                    ? null
                    : Number(data.settings.commission_cap),
                )
              }
            >
              <Square size={15} />
              Arrêter
            </button>
          </div>
        ) : (
          <button
            className="button primary"
            onClick={() => setSessionForm(true)}
          >
            <Plus size={19} />
            Ajouter une session
          </button>
        )}
      </header>
      <Stopwatch />
      <div className="overview">
        <section className="slab activity">
          <div className="slab-head">
            <h2>
              <ChartNoAxesColumn size={20} />
              Activité freelance
            </h2>
            <span>7 derniers jours</span>
          </div>
          <div className="week-plot">
            <div className="week-total">
              <strong>{minutesLabel(total)}</strong>
              <span>{week.reduce((n, d) => n + d.count, 0)} sessions</span>
              <div className="day-summary" aria-live="polite" aria-atomic="true">
                <p>{selectedActivity.key === day ? "Aujourd’hui" : short(selectedActivity.key, { weekday: "short", day: "numeric", month: "short" })}</p>
                <b>{minutesLabel(selectedActivity.minutes)}</b>
              </div>
            </div>
            <div className="week-bars" role="group" aria-label="Activité des sept derniers jours">
              {week.map((d) => (
                <button
                  type="button"
                  key={d.key}
                  className={d.key === day ? "current" : ""}
                  aria-current={d.key === day ? "date" : undefined}
                  aria-pressed={d.key === selectedActivity.key}
                  aria-label={`${short(d.key, { weekday: "long", day: "numeric", month: "long" })}, ${minutesLabel(d.minutes)}, ${d.count} ${d.count === 1 ? "session" : "sessions"}`}
                  onClick={() => setActivityDay(d.key)}
                >
                  <span>
                    {d.minutes
                      ? minutesLabel(d.minutes).replace(" h ", "h")
                      : "–"}
                  </span>
                  <i
                    style={{
                      height:
                        "max(2px, calc(var(--plot-height, 82px) * " +
                        d.minutes / max +
                        "))",
                    }}
                  />
                  <time dateTime={d.key}>
                    {short(d.key, { weekday: "short" }).replace(".", "")}
                  </time>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="slab ledger">
          <div className="slab-head">
            <h2>
              <WalletCards size={19} />
              Freelance
            </h2>
            <span>{short(day, { month: "long" })}</span>
          </div>
          <div className="ledger-main">
            <span>Travail valorisé</span>
            <strong className={financeMetricTone("valued", finances.valued)}>{euro(finances.valued)}</strong>
          </div>
          <div className={`track${finances.valued > 0 ? "" : " track-neutral"}`}>
            <i style={{ width: ratio + "%" }} />
          </div>
          <div className="split-money">
            <div>
              Reçu<b className={financeMetricTone("received", finances.received)}>{euro(finances.received)}</b>
            </div>
            <div>
              À recevoir<b className={financeMetricTone("remaining", finances.remaining)}>{euro(finances.remaining)}</b>
            </div>
          </div>
          <Link className="jump" to="/freelance">
            Ouvrir les clients <ArrowUpRight size={15} />
          </Link>
        </section>
        <section className="slab journal">
          <div className="slab-head">
            <h2>
              <History size={19} />
              Dernières sessions
            </h2>
            <Link className="jump" to="/freelance">
              Tout voir <ArrowUpRight size={15} />
            </Link>
          </div>
          {recent.length ? (
            recent.map((x) => {
              const client = data.clients.find((c) => c.id === x.client_id);
              return (
                <button
                  className="logrow"
                  key={x.id}
                  onClick={() => setSelected(x)}
                >
                  <span
                    aria-hidden
                    className={
                      "monogram ink" + (data.clients.indexOf(client!) % 3)
                    }
                  >
                    {client?.name.replace(/[^A-Z]/g, "").slice(0, 2) ||
                      client?.name.slice(0, 1)}
                  </span>
                  <span>
                    <b>{x.title}</b>
                    <small>
                      {client?.name} ·{" "}
                      {data.projects.find((p) => p.id === x.project_id)?.name ||
                        "Sans mission"}
                    </small>
                  </span>
                  <time dateTime={x.session_date}>
                    {short(x.session_date, { day: "numeric", month: "short" })}
                  </time>
                  <strong>{minutesLabel(Number(x.duration_minutes ?? 0))}</strong>
                  <span>{euro(Number(x.net_amount))}</span>
                  <ChevronRight size={15} />
                </button>
              );
            })
          ) : (
            <Empty>Aucune session enregistrée.</Empty>
          )}
        </section>
        <section className={`slab routine${todayHabits.length ? "" : " routine-empty"}`}>
          <div className="slab-head">
            <h2>
              <ListChecks size={20} />
              Habitudes
            </h2>
            {todayHabits.length > 0 && (
              <span aria-live="polite">{habitSummary.completed} / {habitSummary.scheduled}</span>
            )}
          </div>
          {todayHabits.length ? (
            todayHabits.map((habit) => {
              const entry = data.habitEntries.find(
                (item) => item.habit_id === habit.id && item.entry_date === day,
              );
              return (
                <button
                  className="routine-line"
                  aria-pressed={!!entry?.completed}
                  key={habit.id}
                  onClick={() =>
                    void (entry
                      ? data.update("habit_entries", entry.id, {
                          completed: !entry.completed,
                        })
                      : data.create("habit_entries", {
                          habit_id: habit.id,
                          entry_date: day,
                          completed: true,
                        }))
                  }
                >
                  <i>{entry?.completed && <Check size={14} />}</i>
                  {habit.name}
                </button>
              );
            })
          ) : (
            <Empty>Aucune habitude prévue.</Empty>
          )}
          <Link className="jump" to="/habits">
            Voir la semaine <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
      {sessionForm && (
        <Modal
          title="Ajouter une session"
          onClose={() => setSessionForm(false)}
        >
          <SessionForm onDone={() => setSessionForm(false)} />
        </Modal>
      )}
      {selected && (
        <SessionDetailsModal
          session={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}
