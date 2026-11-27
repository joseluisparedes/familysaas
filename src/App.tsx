import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { HogarProvider, useHogar } from "@/context/HogarContext";
import { LoginPage } from "@/features/auth/LoginPage";
import { BalanceBIPage } from "@/features/bi/BalanceBIPage";
import { CatalogPage } from "@/features/catalog/CatalogPage";
import { CompraEnRutaPage } from "@/features/comprador/CompraEnRutaPage";
import { SharedListPage } from "@/features/comprador/SharedListPage";
import { CyclesPage } from "@/features/cycles/CyclesPage";
import { ModulesHubPage } from "@/features/modules/ModulesHubPage";
import { PlatformPage } from "@/features/platform/PlatformPage";
import { QueFaltaPage } from "@/features/solicitante/QueFaltaPage";
import { UsersPage } from "@/features/users/UsersPage";

const queryClient = new QueryClient();

function AppRoutes() {
  const {
    session,
    hogarActivo,
    comprasHabilitado,
    online,
    pendingSyncCount,
    syncNow,
    logout,
  } = useHogar();
  const location = useLocation();

  if (location.pathname.startsWith("/compartir/")) {
    return (
      <Routes>
        <Route path="/compartir/:token" element={<SharedListPage />} />
      </Routes>
    );
  }

  if (session.mode === "guest") {
    return (
      <Routes>
        <Route path="/compartir/:token" element={<SharedListPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  if (session.mode === "platform") {
    return (
      <Routes>
        <Route path="/platform" element={<PlatformPage />} />
        <Route path="*" element={<Navigate to="/platform" replace />} />
      </Routes>
    );
  }

  const user = session.usuario;
  if (!user) return null;

  return (
    <AppShell
      hogarNombre={hogarActivo.nombre}
      usuarioNombre={user.nombre}
      rol={user.rol}
      comprasHabilitado={comprasHabilitado}
      online={online}
      pendingSyncCount={pendingSyncCount}
      onSyncNow={() => void syncNow()}
      onLogout={logout}
    >
      <Routes>
        <Route path="/compartir/:token" element={<SharedListPage />} />
        <Route path="/modulos" element={<ModulesHubPage />} />
        {comprasHabilitado ? (
          <>
            <Route path="/que-falta" element={<QueFaltaPage />} />
            <Route path="/comprar" element={<CompraEnRutaPage />} />
            <Route path="/ciclos" element={<CyclesPage />} />
            <Route path="/balance" element={<BalanceBIPage />} />
            <Route path="/catalogo" element={<CatalogPage />} />
          </>
        ) : (
          <Route
            path="*"
            element={
              <div className="rounded-2xl border border-border-subtle bg-surface p-8 text-center">
                <p className="font-display text-lg font-bold text-ink">
                  Módulo de Compras desactivado
                </p>
                <p className="mt-1 text-sm text-ink-muted">
                  Este módulo no está habilitado para tu hogar actualmente.
                </p>
              </div>
            }
          />
        )}
        {user.rol === "propietario" && (
          <Route path="/usuarios" element={<UsersPage />} />
        )}
        <Route path="*" element={<Navigate to="/modulos" replace />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <HogarProvider>
        <HashRouter>
          <AppRoutes />
        </HashRouter>
      </HogarProvider>
    </QueryClientProvider>
  );
}
