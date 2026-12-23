import {
  ArrowDown,
  ArrowUp,
  Archive,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileText,
  ListFilter,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAppData } from "../../app/AppDataProvider";
import { AppSelect } from "../../components/ui/AppSelect";
import {
  ClientForm,
  MissionForm,
  PaymentForm,
  SessionForm,
} from "../../components/ui/Forms";
import { Empty, Modal, Status } from "../../components/ui/Modal";
import {
  clientSummary,
  compareSessionsNewestFirst,
  financialDataForPeriod,
  financialPeriodPreference,
  financialSummary,
  financeMetricTone,
  preferredFreelanceClient,
  projectsForClient,
  sessionPaymentState,
  visibleFreelanceClients,
} from "../../lib/finance";
import type { FinancialPeriod } from "../../lib/finance";
import { dateLabel, euro, minutesLabel } from "../../lib/format";
import {
  moveClientInOrder,
  reconcileClientOrder,
} from "../../lib/clientOrder";
import { noteDisplayTitle } from "../../lib/notes";
import {
  missionCardClassName,
  missionStatusPresentation,
} from "../../lib/missionPresentation";
import type { Client, Payment, Project, WorkSession } from "../../types/domain";
import { PaymentDetailsModal } from "./PaymentDetailsModal";
import { FreelanceAnalytics } from "./FreelanceAnalytics";
import { ReportPanel } from "./ReportPanel";
import { SessionDetailsModal } from "./SessionDetailsModal";
import "./freelance-polish.css";

type Period = FinancialPeriod;
type ModalName =
  | "client"
  | "edit-client"
  | "mission"
  | "edit-mission"
  | "session"
  | "quick-session"
  | "sessions"
  | "payment"
  | "report"
  | null;

export function FreelancePage() {
  const data = useAppData();
  const selectedClientKey = `rayzk.freelance.selected-client.${data.userId}`;
  const [rememberedClientId, setRememberedClientId] = useState(() => {
    try {
      return window.localStorage.getItem(selectedClientKey) ?? "";
    } catch {
      return "";
    }
  });
  const [mobileDetail, setMobileDetail] = useState<boolean | null>(null);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const periodStorageKey = `rayzk.freelance.period.${data.userId}`;
  const [period, setPeriod] = useState<Period>(() => {
    try {
      return financialPeriodPreference(window.localStorage.getItem(periodStorageKey));
    } catch {
      return "month";
    }
  });
  const [modal, setModal] = useState<ModalName>(null);
  const [missionId, setMissionId] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const clientOrderKey = `rayzk.freelance.client-order.${data.userId}`;
  const [clientOrder, setClientOrder] = useState<string[]>(() => {
    try {
      const stored = JSON.parse(window.localStorage.getItem(clientOrderKey) ?? "[]");
      return Array.isArray(stored)
        ? stored.filter((value): value is string => typeof value === "string")
        : [];
    } catch {
      return [];
    }
  });
  const unorderedVisibleClients = useMemo(
    () => visibleFreelanceClients(data.clients),
    [data.clients],
  );
  const orderedClientIds = useMemo(
    () =>
      reconcileClientOrder(
        unorderedVisibleClients.map((item) => item.id),
        clientOrder,
      ),
    [clientOrder, unorderedVisibleClients],
  );
  const visibleClients = useMemo(() => {
    const byId = new Map(unorderedVisibleClients.map((item) => [item.id, item]));
    return orderedClientIds.flatMap((id) => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }, [orderedClientIds, unorderedVisibleClients]);

  useEffect(() => {
    if (data.loading) return;
    try {
      window.localStorage.setItem(clientOrderKey, JSON.stringify(orderedClientIds));
    } catch {
      /* L’ordre courant reste utilisable si le stockage est indisponible. */
    }
  }, [clientOrderKey, data.loading, orderedClientIds]);
  useEffect(() => {
    try {
      window.localStorage.setItem(periodStorageKey, period);
    } catch {
      /* La période reste utilisable pour la session si le stockage est indisponible. */
    }
  }, [period, periodStorageKey]);
  const scoped = financialDataForPeriod(data.sessions, data.payments, period);
  const client = preferredFreelanceClient(visibleClients, data.sessions, rememberedClientId);
  const showMobileDetail = Boolean(client && (mobileDetail ?? (client.id === rememberedClientId)));
  const rememberClient = (id: string) => {
    setRememberedClientId(id);
    try {
      if (id) window.localStorage.setItem(selectedClientKey, id);
      else window.localStorage.removeItem(selectedClientKey);
    } catch {
      /* Le client reste sélectionné pour cette visite. */
    }
  };
  const summary = globalSummary(
    data.clients,
    data.projects,
    scoped.sessions,
    data.allocations,
  );
  const selectClient = (id: string) => {
    rememberClient(id);
    setMissionId(null);
    setMobileDetail(true);
  };
  const moveClient = (id: string, direction: -1 | 1) => {
    setClientOrder((current) =>
      moveClientInOrder(
        reconcileClientOrder(
          unorderedVisibleClients.map((item) => item.id),
          current,
        ),
        id,
        direction,
      ),
    );
  };
  const archiveClient = async () => {
    if (!client) return;
    try {
      await data.update("clients", client.id, { status: "archived" });
      setConfirmArchive(false);
      setMissionId(null);
      rememberClient("");
      setMobileDetail(false);
      setModal(null);
    } catch {
      /* La bannière de synchronisation affiche l’erreur et garde la confirmation ouverte. */
    }
  };
  return (
    <section className="page freelance-v051">
      <div className="page-intro freelance-intro">
        <h1>Freelance</h1>
        <button className="button primary" onClick={() => setModal(client ? "quick-session" : "client")}>
          <Plus size={16} /> {client ? "Ajouter une session" : "Ajouter un client"}
        </button>
      </div>
      <section className="panel freelance-global">
        <header className="section-title">
          <div>
            <p className="eyebrow">Vue globale</p>
            <h2>Suivi professionnel</h2>
          </div>
          <div className="freelance-global-actions">
            <Link to="/bilan" className="button subtle"><FileText size={16}/> Bilan</Link>
            <button
              className="button subtle analytics-trigger"
              type="button"
              onClick={() => setAnalyticsOpen(true)}
            >
              <BarChart3 size={16} /> Analyses
            </button>
            <AppSelect
              className="period-select"
              ariaLabel="Période de la vue globale"
              value={period}
              onChange={(value) => setPeriod(value as Period)}
              options={[
                { value: "week", label: "Cette semaine" },
                { value: "month", label: "Ce mois" },
                { value: "year", label: "Cette année" },
                { value: "all", label: "Tout" },
              ]}
            />
          </div>
        </header>
        <div className="metric-grid four">
          <Metric
            label="Travail valorisé"
            value={euro(summary.valued)}
            tone={financeMetricTone("valued", summary.valued)}
          />
          <Metric label="Reçu" value={euro(summary.received)} tone={financeMetricTone("received", summary.received)} />
          <Metric
            label="À recevoir"
            value={euro(summary.remaining)}
            tone={financeMetricTone("remaining", summary.remaining)}
          />
          <Metric
            label="Actifs"
            value={`${summary.activeClients} clients · ${summary.activeMissions} missions`}
            wrapValue
          />
        </div>
      </section>
      <div className={`freelance-split ${showMobileDetail ? "mobile-detail" : ""}`}>
        <aside className="client-pane">
          <header>
            <div>
              <p className="eyebrow">Clients</p>
              <h2>Relations</h2>
            </div>
            <button
              className="icon-button"
              onClick={() => setModal("client")}
              aria-label="Ajouter un client"
            >
              <Plus size={18} />
            </button>
          </header>
          <div className="client-list-v051">
            {visibleClients.map((item, index) => {
              const pending = clientSummary(
                item.id,
                data.sessions,
                data.allocations,
              ).remaining;
              return (
                <div
                  className={`client-list-row ${item.id === client?.id ? "selected" : ""}`}
                  key={item.id}
                >
                  <button
                    className="client-list-main"
                    onClick={() => selectClient(item.id)}
                  >
                    <span>
                      <b>{item.name}</b>
                      <small>
                        {pending > 0 ? `${euro(pending)} à recevoir` : "À jour"}
                      </small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                  <span className="client-order-actions" aria-label={`Réordonner ${item.name}`}>
                    <button
                      className="client-order-button"
                      disabled={index === 0}
                      onClick={() => moveClient(item.id, -1)}
                      aria-label={`Monter ${item.name}`}
                      title="Monter"
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      className="client-order-button"
                      disabled={index === visibleClients.length - 1}
                      onClick={() => moveClient(item.id, 1)}
                      aria-label={`Descendre ${item.name}`}
                      title="Descendre"
                    >
                      <ArrowDown size={13} />
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
        <main className="client-workspace-v051">
          {client ? (
            <ClientWorkspace
              client={client}
              period={period}
              onBack={() => setMobileDetail(false)}
              onModal={setModal}
              missionId={missionId}
              setMissionId={setMissionId}
            />
          ) : (
            <Empty>Ajoutez ou sélectionnez un client.</Empty>
          )}
        </main>
      </div>
      {modal === "client" && (
        <Modal title="Nouveau client" onClose={() => setModal(null)}>
          <ClientForm onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === "edit-client" && client && (
        <Modal
          title="Modifier le client"
          onClose={() => {
            setConfirmArchive(false);
            setModal(null);
          }}
        >
          <ClientForm client={client} onDone={() => setModal(null)} />
          <div className="client-archive-zone">
            {!confirmArchive ? (
              <button
                className="button danger-secondary"
                onClick={() => setConfirmArchive(true)}
              >
                <Archive size={16} /> Archiver ce client
              </button>
            ) : (
              <section className="danger-confirm">
                <p><b>Archiver « {client.name} » ?</b></p>
                <p>
                  Le client disparaîtra de Relations, mais ses missions, sessions,
                  règlements et notes seront conservés.
                </p>
                <div className="button-row">
                  <button
                    className="button subtle"
                    disabled={data.saving}
                    onClick={() => setConfirmArchive(false)}
                  >
                    Annuler
                  </button>
                  <button
                    className="button danger-secondary"
                    disabled={data.saving}
                    onClick={() => void archiveClient()}
                  >
                    <Archive size={16} />
                    {data.saving ? "Archivage…" : "Confirmer l’archivage"}
                  </button>
                </div>
              </section>
            )}
          </div>
        </Modal>
      )}
      {modal === "mission" && client && (
        <Modal title="Nouvelle mission" onClose={() => setModal(null)}>
          <MissionForm clientId={client.id} onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === "edit-mission" && missionId && (
        <MissionEditor
          mission={data.projects.find((item) => item.id === missionId)}
          onClose={() => setModal(null)}
        />
      )}{" "}
      {modal === "quick-session" && client && (
        <Modal title="Ajouter une session" onClose={() => setModal(null)}>
          <SessionForm clientId={client.id} onDone={() => setModal(null)} />
        </Modal>
      )}
      {modal === "session" && client && (
        <Modal title="Ajouter une session" onClose={() => setModal(null)}>
          <SessionForm
            clientId={client.id}
            projectId={missionId ?? undefined}
            lockClient
            onDone={() => setModal(null)}
          />
        </Modal>
      )}
      {modal === "payment" && client && (
        <Modal title="Enregistrer un règlement" onClose={() => setModal(null)}>
          <PaymentForm
            client={client}
            projectId={missionId ?? undefined}
            onDone={() => setModal(null)}
          />
        </Modal>
      )}
      {modal === "sessions" && client && (
        <SessionsModal
          client={client}
          initialMission={missionId}
          onClose={() => setModal(null)}
        />
      )}{" "}
      {modal === "report" && client && (
        <Modal title="Rapport client" onClose={() => setModal(null)}>
          <ReportPanel
            clientId={client.id}
            projectId={missionId ?? undefined}
          />
        </Modal>
      )}
      {analyticsOpen && (
        <Modal title="Analyses Freelance" onClose={() => setAnalyticsOpen(false)}>
          <FreelanceAnalytics
            sessions={data.sessions}
            period={period}
            onPeriodChange={setPeriod}
          />
        </Modal>
      )}
    </section>
  );
}

function ClientWorkspace({
  client,
  period,
  onBack,
  onModal,
  missionId,
  setMissionId,
}: {
  client: Client;
  period: Period;
  onBack: () => void;
  onModal: (value: ModalName) => void;
  missionId: string | null;
  setMissionId: (id: string | null) => void;
}) {
  const data = useAppData();
  const navigate = useNavigate();
  const scoped = financialDataForPeriod(
    data.sessions.filter((item) => item.client_id === client.id),
    data.payments.filter((item) => item.client_id === client.id),
    period,
  );
  const sessions = scoped.sessions;
  const missions = projectsForClient(client.id, data.projects);
  const summary = clientSummary(
    client.id,
    sessions,
    data.allocations,
  );
  const recent = sessions
    .slice()
    .sort(compareSessionsNewestFirst)
    .slice(0, 5);
  return (
    <>
      <header className="client-workspace-head">
        <button className="mobile-back" onClick={onBack}>
          <ChevronLeft size={16} /> Clients
        </button>
        <div>
          <p className="eyebrow">Client sélectionné</p>
          <h2>{client.name}</h2>
          <span>
            {client.hourly_rate === null
              ? "Tarif global"
              : `${euro(Number(client.hourly_rate))} / h`}
          </span>
        </div>
        <div className="workspace-actions">
          <button
            className="button subtle"
            onClick={() => onModal("edit-client")}
          >
            <Pencil size={15} /> Modifier
          </button>
          <button className="button primary" onClick={() => onModal("session")}>
            <Plus size={16} /> Ajouter une session
          </button>
        </div>
      </header>
      <div className="metric-grid three">
        <Metric
          label="Travail valorisé"
          value={euro(summary.generated)}
          tone={financeMetricTone("valued", summary.generated)}
        />
        <Metric label="Reçu" value={euro(summary.received)} tone={financeMetricTone("received", summary.received)} />
        <Metric
          label="À recevoir"
          value={euro(summary.remaining)}
          tone={financeMetricTone("remaining", summary.remaining)}
        />
      </div>
      <section className="workspace-section">
        <header>
          <div>
            <p className="eyebrow">Sessions</p>
            <h3>Récentes</h3>
          </div>
          <button className="text-link" onClick={() => onModal("sessions")}>
            Voir toutes les sessions
          </button>
        </header>
        {recent.length ? (
          <div className="session-list-v051">
            {recent.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                mission={data.projects.find(
                  (item) => item.id === session.project_id,
                )}
              />
            ))}
          </div>
        ) : (
          <Empty>Aucune session pour cette période.</Empty>
        )}
      </section>
      <section className="workspace-section">
        <header>
          <div>
            <p className="eyebrow">Missions</p>
            <h3>Travail regroupé</h3>
          </div>
          <button className="text-link" onClick={() => onModal("mission")}>
            Ajouter une mission
          </button>
        </header>
        {missions.length ? (
          <div className="mission-list">
            {missions.map((mission) => (
              <MissionRow
                key={mission.id}
                mission={mission}
                client={client}
                selected={mission.id === missionId}
                onClick={() => {
                  setMissionId(mission.id);
                  onModal("edit-mission");
                }}
                onSession={() => {
                  setMissionId(mission.id);
                  onModal("session");
                }}
              />
            ))}
          </div>
        ) : (
          <Empty>Les petites interventions peuvent rester sans mission.</Empty>
        )}
      </section>
      <ClientNotes
        client={client}
        onOpen={(noteId) => navigate(`/notes/${noteId}`)}
        onCreate={() => navigate(`/notes?newClient=${client.id}`)}
        onViewAll={() => navigate(`/notes?client=${client.id}`)}
      />
      <PaymentHistory client={client} />
      <div className="workspace-footer-actions">
        <button className="button subtle" onClick={() => onModal("payment")}>
          Enregistrer un règlement
        </button>
        <button className="button subtle" onClick={() => onModal("report")}>
          <FileText size={15} /> Rapport
        </button>
        <button className="button subtle" onClick={() => onModal("sessions")}>
          <ListFilter size={15} /> Filtrer les sessions
        </button>
      </div>
    </>
  );
}

function ClientNotes({
  client,
  onOpen,
  onCreate,
  onViewAll,
}: {
  client: Client;
  onOpen: (noteId: string) => void;
  onCreate: () => void;
  onViewAll: () => void;
}) {
  const { notes } = useAppData();
  const recent = notes
    .filter((note) => note.client_id === client.id)
    .slice()
    .sort(
      (a, b) =>
        b.updated_at.localeCompare(a.updated_at) ||
        b.created_at.localeCompare(a.created_at),
    )
    .slice(0, 3);
  return (
    <section className="workspace-section client-notes-section">
      <header>
        <div>
          <p className="eyebrow">Brouillons</p>
          <h3>Notes</h3>
        </div>
        <div className="client-note-actions">
          <button className="text-link" onClick={onCreate}>Nouvelle note</button>
          <button className="text-link" onClick={onViewAll}>Voir toutes les notes</button>
        </div>
      </header>
      {recent.length ? (
        <div className="client-note-list">
          {recent.map((note) => (
            <button key={note.id} onClick={() => onOpen(note.id)}>
              <span>
                <b>{noteDisplayTitle(note)}</b>
                <small>
                  {new Intl.DateTimeFormat('fr-FR', {
                    day: '2-digit',
                    month: 'short',
                  }).format(new Date(note.updated_at))}
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      ) : (
        <Empty>Aucune note pour ce client.</Empty>
      )}
    </section>
  );
}

function MissionEditor({
  mission,
  onClose,
}: {
  mission?: Project;
  onClose: () => void;
}) {
  const data = useAppData();
  const [confirming, setConfirming] = useState(false);
  if (!mission) return null;
  const count = data.sessions.filter(
    (item) => item.project_id === mission.id,
  ).length;
  const remove = async () => {
    try {
      await data.manage("delete_project_keep_sessions", {
        p_project_id: mission.id,
      });
      onClose();
    } catch {
      /* AppShell exposes the request error. */
    }
  };
  return (
    <Modal title="Modifier la mission" onClose={onClose}>
      <MissionForm
        clientId={mission.client_id}
        mission={mission}
        onDone={onClose}
      />
      <div className="mission-editor-danger">
        <button
          className="button danger-secondary mission-delete-trigger"
          disabled={data.saving}
          onClick={() => setConfirming(true)}
        >
          <Trash2 size={16} /> Supprimer définitivement
        </button>
        {confirming && (
          <section className="danger-confirm">
            <p>
              <b>Supprimer définitivement cette mission ?</b>
            </p>
            <p>
              {count
                ? `Cette mission contient ${count} session(s). Elles seront conservées sans mission.`
                : "Cette mission ne contient aucune session."}
            </p>
            <div className="button-row">
              <button
                className="button subtle"
                onClick={() => setConfirming(false)}
              >
                Annuler
              </button>
              <button
                className="button brick"
                disabled={data.saving}
                onClick={() => void remove()}
              >
                {data.saving ? "Suppression…" : "Confirmer la suppression"}
              </button>
            </div>
          </section>
        )}
      </div>
    </Modal>
  );
}

function PaymentHistory({ client }: { client: Client }) {
  const data = useAppData();
  const [payment, setPayment] = useState<Payment | null>(null);
  const payments = data.payments
    .filter((item) => item.client_id === client.id)
    .slice()
    .sort(
      (a, b) =>
        b.payment_date.localeCompare(a.payment_date) ||
        b.created_at.localeCompare(a.created_at),
    );
  return (
    <section className="workspace-section">
      <header>
        <div>
          <p className="eyebrow">Règlements</p>
          <h3>Historique des règlements</h3>
        </div>
      </header>
      {payments.length ? (
        <div className="payment-history">
          {payments.map((item) => {
            const allocations = data.allocations.filter(
              (allocation) => allocation.payment_id === item.id,
            );
            const allocated = allocations.reduce(
              (sum, allocation) => sum + Number(allocation.allocated_amount),
              0,
            );
            const unallocated = Math.max(
              0,
              Number(item.amount_received) - allocated,
            );
            return (
              <button
                className="payment-history-row"
                key={item.id}
                onClick={() => setPayment(item)}
              >
                <span>
                  <b>
                    {euro(Number(item.amount_received))} reçus le{" "}
                    {item.payment_date}
                  </b>
                  <small>
                    {euro(allocated)} attribués à {allocations.length}{" "}
                    session(s) · {euro(unallocated)} non attribués
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            );
          })}
        </div>
      ) : (
        <Empty>Aucun règlement enregistré.</Empty>
      )}
      {payment && (
        <PaymentDetailsModal
          payment={payment}
          onClose={() => setPayment(null)}
        />
      )}
    </section>
  );
}

function SessionsModal({
  client,
  initialMission,
  onClose,
}: {
  client: Client;
  initialMission: string | null;
  onClose: () => void;
}) {
  const data = useAppData();
  const [filter, setFilter] = useState<"all" | "month" | "paid" | "unpaid">(
    "all",
  );
  const [mission, setMission] = useState(initialMission ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  let sessions = data.sessions.filter((item) => item.client_id === client.id);
  if (filter === "month")
    sessions = sessions.filter((item) =>
      item.session_date.startsWith(new Date().toISOString().slice(0, 7)),
    );
  if (filter === "paid")
    sessions = sessions.filter(
      (item) => sessionPaymentState(item, data.allocations) === "paid",
    );
  if (filter === "unpaid")
    sessions = sessions.filter(
      (item) => sessionPaymentState(item, data.allocations) !== "paid",
    );
  if (mission === "none")
    sessions = sessions.filter((item) => !item.project_id);
  else if (mission)
    sessions = sessions.filter((item) => item.project_id === mission);
  if (from) sessions = sessions.filter((item) => item.session_date >= from);
  if (to) sessions = sessions.filter((item) => item.session_date <= to);
  sessions = sessions.slice().sort(compareSessionsNewestFirst);
  const missions = projectsForClient(client.id, data.projects);
  return (
    <Modal title={`Sessions · ${client.name}`} onClose={onClose}>
      <div className="filter-row session-filter-tabs">
        <button
          className={filter === "all" ? "selected" : ""}
          onClick={() => setFilter("all")}
        >
          Toutes
        </button>
        <button
          className={filter === "month" ? "selected" : ""}
          onClick={() => setFilter("month")}
        >
          Ce mois-ci
        </button>
        <button
          className={filter === "paid" ? "selected" : ""}
          onClick={() => setFilter("paid")}
        >
          Payées
        </button>
        <button
          className={filter === "unpaid" ? "selected" : ""}
          onClick={() => setFilter("unpaid")}
        >
          À recevoir
        </button>
      </div>
      <details className="secondary-filters">
        <summary>Filtres</summary>
        <label className="field">
          <span>Mission</span>
          <AppSelect
            ariaLabel="Filtrer les sessions par mission"
            value={mission}
            onChange={setMission}
            options={[
              { value: "", label: "Toutes les missions" },
              { value: "none", label: "Sans mission" },
              ...missions.map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        </label>
        <div className="field-row">
          <label className="field">
            <span>Du</span>
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Au</span>
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </label>
        </div>
      </details>
      <div className="session-list-v051">
        {sessions.map((session) => (
          <SessionRow
            key={session.id}
            session={session}
            mission={data.projects.find((item) => item.id === session.project_id)}
          />
        ))}
      </div>
    </Modal>
  );
}

function MissionRow({
  mission,
  client,
  selected,
  onClick,
  onSession,
}: {
  mission: Project;
  client: Client;
  selected: boolean;
  onClick: () => void;
  onSession: () => void;
}) {
  const data = useAppData();
  const sessions = data.sessions.filter(
    (item) => item.project_id === mission.id,
  );
  const summary = clientSummary(
    client.id,
    sessions,
    data.allocations,
  );
  const status = missionStatusPresentation(mission.status);
  return (
    <article className={missionCardClassName(selected)}>
      <button onClick={onClick}>
        <span>
          <b>{mission.name}</b>
          <small>
            <span className={`mission-status-text ${status.tone}`}>
              {status.label}
            </span>
            <span aria-hidden="true"> · </span>
            {minutesLabel(
              sessions.reduce(
                (sum, item) => sum + Number(item.duration_minutes || 0),
                0,
              ),
            )}
          </small>
        </span>
        <strong>
          {euro(summary.generated)}
          <small>{euro(summary.remaining)} à recevoir</small>
        </strong>
      </button>
      <button
        className="icon-button"
        onClick={onSession}
        aria-label="Ajouter une session à cette mission"
      >
        <Plus size={16} />
      </button>
    </article>
  );
}

export function SessionRow({
  session,
  mission,
}: {
  session: WorkSession;
  mission?: Project;
}) {
  const data = useAppData();
  const [opened, setOpened] = useState(false);
  const state = sessionPaymentState(session, data.allocations);
  return (
    <>
      <article
        className="session-row-v051 session-openable"
        tabIndex={0}
        role="button"
        onClick={() => setOpened(true)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpened(true);
          }
        }}
      >
        <div>
          <button
            className="session-title-button"
            onClick={() => setOpened(true)}
          >
            {session.title}
          </button>
          <small className="session-row-meta">
            <time dateTime={session.session_date}>{dateLabel(session.session_date)}</time>
            <span>{minutesLabel(Number(session.duration_minutes || 0))}</span>
            {mission && <span>{mission.name}</span>}
          </small>
        </div>
        <div>
          <strong>{euro(Number(session.net_amount))}</strong>
          <Status>
            {state === "paid"
              ? "Payée"
              : state === "partial"
                ? "Partiellement payée"
                : "Non payée"}
          </Status>
        </div>
      </article>
      {opened && (
        <SessionDetailsModal
          session={session}
          onClose={() => setOpened(false)}
        />
      )}
    </>
  );
}
function Metric({
  label,
  value,
  tone = "",
  wrapValue = false,
}: {
  label: string;
  value: string;
  tone?: string;
  wrapValue?: boolean;
}) {
  return (
    <div className={`metric ${wrapValue ? "wrap-value" : ""}`}>
      <span>{label}</span>
      <strong className={tone ? `amount-${tone}` : undefined}>{value}</strong>
    </div>
  );
}
function globalSummary(
  clients: Client[],
  projects: Project[],
  sessions: WorkSession[],
  allocations: ReturnType<typeof useAppData>["allocations"],
) {
  const totals = financialSummary(sessions, allocations);
  return {
    ...totals,
    activeClients: clients.filter((item) => item.status === "active").length,
    activeMissions: projects.filter((item) => item.status === "in_progress")
      .length,
  };
}
