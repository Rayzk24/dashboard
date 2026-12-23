import {
  LayoutDashboard,
  CalendarRange,
  Ellipsis,
  FolderKanban,
  ListChecks,
  LogOut,
  NotebookPen,
  Settings,
  UserRound,
  Users,
} from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { motion, useReducedMotion } from 'framer-motion';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppData } from '../../app/AppDataProvider';
import { dateLabel } from '../../lib/format';
import { logicalDayKey } from '../../lib/habits';
import { useMobileViewport } from './useMobileViewport';

const navigation = [
  { to: '/', label: 'Accueil', icon: LayoutDashboard },
  { to: '/habits', label: 'Habitudes', icon: ListChecks },
  { to: '/freelance', label: 'Freelance', icon: Users },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/personnel', label: 'Personnel', icon: UserRound },
  { to: '/projets', label: 'Projets', icon: FolderKanban },
  { to: '/bilan', label: 'Bilan', icon: CalendarRange },
];

export function AppShell({ onSignOut }: { onSignOut: () => void }) {
  useMobileViewport();
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (window.matchMedia('(max-width: 850px)').matches) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  const { error, refresh, saving, settings } = useAppData();
  const navigate = useNavigate();
  const day = logicalDayKey(
    new Date(),
    Number(settings?.day_rollover_hour ?? 5),
  );

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <button className="brand" onClick={() => navigate('/')}>
            <span className="brand-mark brand-mark-refined" aria-hidden="true">R</span>
            <span>
              {settings?.display_name || 'Rayzk'}<b>.</b>
            </span>
          </button>
          <nav>{navigation.map((item) => <NavItem key={item.to} group="sidebar" {...item} />)}</nav>
        </div>
        <div className="sidebar-foot">
          <div className="sidebar-profile">
            <span className="profile-avatar">
              {(settings?.display_name || 'Rayzk').slice(0, 1).toUpperCase()}
            </span>
            <span>
              <b>{settings?.display_name || 'Rayzk'}</b>
              <small>Compte personnel</small>
            </span>
          </div>
          <NavLink to="/settings" className="nav-item">
            <Settings size={19} />
            <span>Réglages</span>
          </NavLink>
          <button className="nav-item" onClick={onSignOut}>
            <LogOut size={19} />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>
      <main className="content">
        <header className="topbar">
          <div>
            <p>{dateLabel(day)}</p>
            <small className={`sync-status ${error ? 'error' : saving ? 'saving' : 'ready'}`}>
              <i />
              {saving
                ? 'Enregistrement…'
                : error
                  ? 'Erreur de synchronisation'
                  : 'Synchronisé'}
            </small>
          </div>
          <button className="mobile-settings" onClick={() => navigate('/settings')} aria-label="Ouvrir les réglages">
            <Settings size={19} />
          </button>
        </header>
        {error ? (
          <div className="error-banner" role="alert">
            <span>{error}</span>
            <button className="text-link" onClick={() => void refresh()}>
              Réessayer
            </button>
          </div>
        ) : null}
        <Outlet />
      </main>
      <nav className="mobile-nav" aria-label="Navigation mobile">
        {navigation.slice(0, 4).map((item) => <NavItem key={item.to} group="mobile" {...item} />)}
        <button type="button" className={`nav-item mobile-more-button ${["/personnel", "/projets", "/bilan", "/settings"].includes(pathname) ? "active" : ""}`} onClick={() => setMoreOpen(true)} aria-expanded={moreOpen} aria-haspopup="dialog">
          <Ellipsis size={19} /><span>Plus</span>
        </button>
      </nav>
      {moreOpen && <Modal title="Plus" onClose={() => setMoreOpen(false)}>
        <nav className="mobile-more-links" aria-label="Autres sections">
          {[...navigation.slice(4), { to: "/settings", label: "Réglages", icon: Settings }].map(({to,label,icon:Icon}) =>
            <NavLink key={to} to={to} className={({isActive}) => `nav-item ${isActive ? "active" : ""}`} onClick={() => setMoreOpen(false)}><Icon size={19}/><span>{label}</span></NavLink>)}
        </nav>
      </Modal>}
    </div>
  );
}

function NavItem({
  to,
  label,
  icon: Icon,
  group,
}: {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  group: "sidebar" | "mobile";
}) {
  const reducedMotion = useReducedMotion();
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.i aria-hidden="true" className="nav-selection-marker"
              layoutId={reducedMotion ? undefined : 'nav-selection-' + group}
              transition={{ duration: 0.18, ease: [0.2, 0.7, 0.2, 1] }} />
          )}
          <Icon size={19} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}
