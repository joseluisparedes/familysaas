import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  ClipboardList,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { SyncStatusBadge } from "@/components/SyncStatusBadge";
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
                roles: ["propietario", "comprador", "solicitante"] as RolHogar[],
              },
              {
                to: "/que-falta",
                label: "Armar pedido",
                icon: ClipboardList,
                roles: ["propietario", "comprador", "solicitante"] as RolHogar[],
              },
              {
                to: "/comprar",
                label: "Comprar",
                icon: ShoppingBag,
                roles: ["propietario", "comprador"] as RolHogar[],
              },
              {
                to: "/balance",
                label: "Balance BI",
                icon: BarChart3,
                roles: ["propietario", "comprador"] as RolHogar[],
              },
              {
                to: "/catalogo",
                label: "Catálogo",
                icon: Package,
                roles: ["propietario", "comprador", "solicitante"] as RolHogar[],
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

  const showSidebar = isInsideMercadoModule || location.pathname === "/usuarios";

  const handleToggleMenu = () => {
    if (window.innerWidth >= 768) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileMenuOpen((prev) => !prev);
    }
  };

  const renderSidebarContent = (onNavigateClose?: () => void) => (
    <>
      <div className="border-b border-border-subtle px-5 py-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-base font-bold text-white">
              H
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-ink">
                {hogarNombre}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {usuarioNombre} · {rol}
              </p>
            </div>
          </div>
          {onNavigateClose && (
            <button
              type="button"
              onClick={onNavigateClose}
              aria-label="Cerrar menú"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle text-ink-muted md:hidden"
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
            className="tap-press mt-3 flex min-h-9 w-full items-center gap-1.5 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-bold text-ink hover:bg-surface-subtle"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Volver a módulos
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
                `tap-press flex min-h-12 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                  isActive
                    ? "bg-brand text-white"
                    : "text-ink-muted hover:bg-surface-subtle hover:text-ink"
                }`
              }
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border-subtle p-3">
        <button
          type="button"
          onClick={() => {
            onNavigateClose?.();
            onLogout();
          }}
          className="tap-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-xs font-semibold text-no-encontrado hover:bg-no-encontrado-soft"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink md:flex">
      {/* Desktop sidebar colapsable */}
      {showSidebar && desktopSidebarOpen && (
        <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-border-subtle md:bg-surface">
          {renderSidebarContent()}
        </aside>
      )}

      {/* Mobile drawer sándwich */}
      {showSidebar && mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[82vw] flex-col bg-surface shadow-xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border-subtle bg-surface/95 px-4 py-3 backdrop-blur-sm md:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {showSidebar && (
              <button
                type="button"
                onClick={handleToggleMenu}
                aria-label="Alternar menú de navegación"
                className="tap-press flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-canvas text-ink hover:bg-surface-subtle"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <div className="min-w-0">
              {showSidebar ? (
                <>
                  <p className="truncate font-display text-sm font-bold text-ink md:hidden">
                    {hogarNombre}
                  </p>
                  <p className="hidden text-sm font-semibold text-ink md:block">
                    {isInsideMercadoModule
                      ? "Listas de Mercado y Pedidos"
                      : "Administración de accesos"}
                  </p>
                </>
              ) : (
                <>
                  <p className="truncate font-display text-base font-bold text-ink">
                    {hogarNombre}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {usuarioNombre} · {rol}
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SyncStatusBadge
              online={online}
              pendingCount={pendingSyncCount}
              onSyncNow={onSyncNow}
            />
            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              className={`tap-press flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-semibold text-ink-muted hover:text-no-encontrado ${
                showSidebar && desktopSidebarOpen ? "md:hidden" : ""
              }`}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 md:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      {showSidebar && (
        <nav
          aria-label="Navegación móvil"
          className="fixed inset-x-0 bottom-0 z-30 flex items-stretch justify-around border-t border-border-subtle bg-surface px-1 pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {isInsideMercadoModule && (
            <button
              type="button"
              onClick={() => navigate("/modulos")}
              className="tap-press flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold text-ink-muted"
            >
              <LayoutGrid className="h-5 w-5" aria-hidden="true" />
              <span className="truncate">Módulos</span>
            </button>
          )}
          {navItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `tap-press flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-semibold ${
                    isActive ? "text-brand" : "text-ink-muted"
                  }`
                }
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}
