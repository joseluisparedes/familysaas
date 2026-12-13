import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  ClipboardList,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Package,
  Plus,
  ShoppingBag,
  Sun,
  Users,
  X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { DespensaIaWidget } from "@/components/DespensaIaWidget";
import { SyncStatusBadge } from "@/components/SyncStatusBadge";
import { useTheme } from "@/lib/theme";
import type { RolHogar } from "@/types/hogar";

interface AppShellProps {
  hogarNombre: string;
  usuarioNombre: string;
  rol: RolHogar;
  comprasHabilitado: boolean;
  online: boolean;
  pendingSyncCount: number;
  onSyncNow?: () => void;
  onLogout: () => void;
  children: ReactNode;
}

export function AppShell({
  hogarNombre,
  usuarioNombre,
  rol,
  comprasHabilitado,
  online,
  pendingSyncCount,
  onSyncNow,
  onLogout,
  children,
}: AppShellProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isInsideMercadoModule = [
    "/ciclos",
    "/que-falta",
    "/comprar",
    "/balance",
    "/catalogo",
  ].some((prefix) => location.pathname.startsWith(prefix));

  const navItems = isInsideMercadoModule
    ? [
        ...(comprasHabilitado
          ? [
              {
                to: "/ciclos",
                label: "Listas",
                icon: CalendarClock,
                roles: [
                  "propietario",
                  "comprador",
                  "solicitante",
                ] as RolHogar[],
              },
              {
                to: "/que-falta",
                label: "Pedido",
                icon: ClipboardList,
                roles: [
                  "propietario",
                  "comprador",
                  "solicitante",
                ] as RolHogar[],
              },
              {
                to: "/comprar",
                label: "Comprar",
                icon: ShoppingBag,
                roles: ["propietario", "comprador"] as RolHogar[],
              },
              {
                to: "/balance",
                label: "Balance",
                icon: BarChart3,
                roles: ["propietario", "comprador"] as RolHogar[],
              },
              {
                to: "/catalogo",
                label: "Catálogo",
                icon: Package,
                roles: [
                  "propietario",
                  "comprador",
                  "solicitante",
                ] as RolHogar[],
              },
            ]
          : []),
      ].filter((item) => item.roles.includes(rol))
    : [
        {
          to: "/modulos",
          label: "Módulos",
          icon: LayoutGrid,
          roles: ["propietario", "comprador", "solicitante"] as RolHogar[],
        },
        {
          to: "/usuarios",
          label: "Accesos",
          icon: Users,
          roles: ["propietario"] as RolHogar[],
        },
      ].filter((item) => item.roles.includes(rol));

  const showSidebar =
    isInsideMercadoModule || location.pathname === "/usuarios";

  const handleToggleMenu = () => {
    if (window.innerWidth >= 768) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  const handleQuickAction = () => {
    if (
      location.pathname.startsWith("/comprar") ||
      location.pathname.startsWith("/que-falta")
    ) {
      window.dispatchEvent(new CustomEvent("hogar:quick-add"));
      return;
    }
    if (comprasHabilitado) {
      navigate("/que-falta");
      return;
    }
    navigate("/modulos");
  };

  const showCenterFab = isInsideMercadoModule && comprasHabilitado;
  const leftMobileNav = showCenterFab ? navItems.slice(0, 2) : navItems;
  const rightMobileNav = showCenterFab ? navItems.slice(2, 4) : [];

  const renderSidebarContent = (onNavigateClose?: () => void) => (
    <>
      <div className="border-b border-border px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary font-display text-sm font-bold text-primary-fg">
              H
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-main">
                {hogarNombre}
              </p>
              <p className="truncate text-xs text-muted">{usuarioNombre}</p>
            </div>
          </div>
          {onNavigateClose && (
            <button
              type="button"
              onClick={onNavigateClose}
              aria-label="Cerrar menú"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-muted md:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {isInsideMercadoModule && (
          <button
            type="button"
            onClick={() => {
              onNavigateClose?.();
              navigate("/modulos");
            }}
            className="tap-press mt-3 flex min-h-11 w-full items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 text-xs font-semibold text-main hover:bg-surface-alt"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Módulos
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Navegación del módulo">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => onNavigateClose?.()}
              className={({ isActive }) =>
                `tap-press flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  isActive
                    ? "bg-primary text-primary-fg"
                    : "text-muted hover:bg-surface-alt hover:text-main"
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={() => {
            onNavigateClose?.();
            onLogout();
          }}
          className="tap-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-danger hover:bg-danger/18"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Salir
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-canvas text-main md:flex">
      {showSidebar && desktopSidebarOpen && (
        <aside className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-card">
          {renderSidebarContent()}
        </aside>
      )}

      {showSidebar && mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-border bg-card">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-border bg-card/95 px-4 py-2.5 backdrop-blur-sm md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {showSidebar && (
              <button
                type="button"
                onClick={handleToggleMenu}
                aria-label="Alternar menú de navegación"
                className="tap-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-canvas text-main hover:bg-surface-alt"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-main">
                {hogarNombre}
              </p>
              <p className="truncate text-xs text-muted">{usuarioNombre}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <SyncStatusBadge
              online={online}
              pendingCount={pendingSyncCount}
              onSyncNow={onSyncNow}
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Cambiar a modo claro"
                  : "Cambiar a modo oscuro"
              }
              className="tap-press flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-canvas text-muted hover:text-main"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              className={`tap-press flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-muted hover:text-danger sm:w-auto sm:gap-1.5 sm:px-3 ${
                showSidebar && desktopSidebarOpen ? "md:hidden" : ""
              }`}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden text-xs font-semibold sm:inline">
                Salir
              </span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 md:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-30 flex items-end justify-around border-t border-border bg-surface-alt px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {leftMobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `tap-press flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold ${
                  isActive ? "text-primary" : "text-muted"
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        {showCenterFab && (
          <div className="flex flex-1 flex-col items-center justify-center pb-2">
            <button
              type="button"
              onClick={handleQuickAction}
              aria-label="Acción rápida agregar"
              className="tap-press -mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-secondary-fg shadow-md ring-4 ring-canvas"
            >
              <Plus className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        )}

        {rightMobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `tap-press flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold ${
                  isActive ? "text-primary" : "text-muted"
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {isInsideMercadoModule && comprasHabilitado && <DespensaIaWidget />}
    </div>
  );
}
