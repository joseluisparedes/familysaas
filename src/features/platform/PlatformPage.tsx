import {
  Activity,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  LogOut,
  Moon,
  Pencil,
  Plus,
  ShieldAlert,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { formatPen } from "@/lib/exportCycle";
import { useTheme } from "@/lib/theme";
import type { RolHogar } from "@/types/hogar";

export function PlatformPage() {
  const {
    session,
    logout,
    hogares,
    allUsuarios,
    planes,
    suscripciones,
    pagos,
    auditoria,
    hogarModulos,
    createHogarPlatform,
    updateHogarPlatform,
    deleteHogarPlatform,
    addUsuarioPlatform,
    updateUsuarioPlatform,
    deleteUsuarioPlatform,
    setHogarEstado,
    toggleHogarCompras,
    registerPagoManual,
    runOverdueCheck,
  } = useHogar();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();

  const isReadOnlySupport = session.platformPerfil === "soporte";

  const [nombreHogar, setNombreHogar] = useState("");
  const [codigoHogar, setCodigoHogar] = useState("");
  const [propNombre, setPropNombre] = useState("");
  const [propCorreo, setPropCorreo] = useState("");
  const [planId, setPlanId] = useState(planes[0]?.id ?? "");
  const [overdueMsg, setOverdueMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Edición/eliminación de hogar
  const [editingHogarId, setEditingHogarId] = useState<string | null>(null);
  const [editHogarDraft, setEditHogarDraft] = useState({
    nombre: "",
    codigo: "",
    planId: "",
  });
  const [deletingHogar, setDeletingHogar] = useState<{
    id: string;
    nombre: string;
  } | null>(null);

  // Gestión de usuarios por hogar
  const [expandedUsersHogarId, setExpandedUsersHogarId] = useState<
    string | null
  >(null);
  const [newUserDraft, setNewUserDraft] = useState<{
    nombre: string;
    correo: string;
    rol: RolHogar;
  }>({ nombre: "", correo: "", rol: "solicitante" });
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserDraft, setEditUserDraft] = useState<{
    nombre: string;
    correo: string;
    rol: RolHogar;
    activo: boolean;
  }>({ nombre: "", correo: "", rol: "solicitante", activo: true });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (isReadOnlySupport) return;
    createHogarPlatform({
      nombre: nombreHogar,
      codigo: codigoHogar,
      propietarioNombre: propNombre,
      propietarioCorreo: propCorreo,
      planId,
    });
    setNombreHogar("");
    setCodigoHogar("");
    setPropNombre("");
    setPropCorreo("");
  };

  const totalIngresos = pagos.reduce((acc, p) => acc + p.monto_centimos, 0);

  return (
    <div className="min-h-screen bg-canvas text-main">
      <header className="border-b border-border bg-card px-4 py-4 text-main md:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>
            <p className="font-display text-xs font-semibold uppercase tracking-wider text-primary">
              Módulo P — Administración de Plataforma SaaS
            </p>
            <h1 className="font-display text-xl font-extrabold text-main">
              {session.platformNombre ?? "Panel Super Admin"}
            </h1>
          </div>
          <div className="flex items-center gap-2">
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
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="tap-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-canvas px-3.5 text-xs font-bold text-main hover:bg-surface-alt"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
        {/* Aviso privacidad operativa RF-P.6 */}
        <div className="alert-info-ui flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold">
          <ShieldAlert
            className="h-4 w-4 shrink-0 text-info"
            aria-hidden="true"
          />
          Aislamiento SaaS activo: las listas de compras y precios internos de
          cada familia no son visibles desde este panel.
        </div>

        {/* Indicadores globales RF-P.19 */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="card-ui">
            <p className="text-xs font-semibold text-muted">Hogares totales</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-main tabular-nums">
              {hogares.length}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold text-muted">Activos / Prueba</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-primary">
              {
                hogares.filter(
                  (h) => h.estado === "activo" || h.estado === "prueba",
                ).length
              }
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-4">
            <p className="text-xs font-semibold text-muted">Usuarios</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-main">
              {allUsuarios.length}
            </p>
          </div>
          {!isReadOnlySupport && (
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-muted">
                Ingresos registrados
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-main tabular-nums">
                {formatPen(totalIngresos)}
              </p>
            </div>
          )}
        </section>

        {/* Alta manual de hogar */}
        {!isReadOnlySupport && (
          <form onSubmit={handleCreate} className="card-ui p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-main">
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
              Alta manual de Hogar (v1)
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-6">
              <input
                type="text"
                placeholder="Nombre (ej. Familia Quispe)"
                value={nombreHogar}
                onChange={(e) => setNombreHogar(e.target.value)}
                className="input-ui px-3 text-base"
                required
              />
              <input
                type="text"
                placeholder="Código (ej. casa-quispe)"
                value={codigoHogar}
                onChange={(e) => setCodigoHogar(e.target.value)}
                className="input-ui px-3 font-mono text-base"
                required
              />
              <input
                type="text"
                placeholder="Nombre propietario"
                value={propNombre}
                onChange={(e) => setPropNombre(e.target.value)}
                className="input-ui px-3 text-base"
                required
              />
              <input
                type="email"
                placeholder="Correo propietario"
                value={propCorreo}
                onChange={(e) => setPropCorreo(e.target.value)}
                className="input-ui px-3 text-base"
                required
              />
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="input-ui px-3 text-base"
              >
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({formatPen(p.precio_centimos)})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="tap-press btn-primary-ui flex items-center justify-center gap-1.5 px-4 text-base"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Crear Hogar
              </button>
            </div>
          </form>
        )}

        {/* Listado de hogares, edición, eliminación y sus usuarios */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold">
              Hogares registrados y usuarios
            </h2>
            {!isReadOnlySupport && (
              <button
                type="button"
                onClick={() => {
                  const count = runOverdueCheck();
                  setOverdueMsg(
                    `Verificación de mora ejecutada: ${count} hogar(es) suspendido(s).`,
                  );
                }}
                className="tap-press min-h-11 rounded-xl border border-border bg-card px-3 text-xs font-bold text-main"
              >
                Ejecutar suspensión por mora
              </button>
            )}
          </div>

          {overdueMsg && (
            <p className="rounded-xl bg-warning/18 px-3 py-2 text-xs font-semibold text-warning">
              {overdueMsg}
            </p>
          )}
          {feedback && (
            <p className="rounded-xl bg-danger/18 px-3 py-2 text-xs font-semibold text-danger">
              {feedback}
            </p>
          )}

          <div className="space-y-3">
            {hogares.map((h) => {
              const sub = suscripciones.find((s) => s.hogar_id === h.id);
              const plan = planes.find((p) => p.id === sub?.plan_id);
              const comprasActivo = hogarModulos[h.id] ?? true;
              const hogarUsers = allUsuarios.filter((u) => u.hogar_id === h.id);
              const isEditingHogar = editingHogarId === h.id;
              const isUsersExpanded = expandedUsersHogarId === h.id;

              return (
                <div
                  key={h.id}
                  className="rounded-2xl border border-border bg-card p-4"
                >
                  {isEditingHogar ? (
                    <div className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={editHogarDraft.nombre}
                        onChange={(e) =>
                          setEditHogarDraft((prev) => ({
                            ...prev,
                            nombre: e.target.value,
                          }))
                        }
                        aria-label="Editar nombre de familia"
                        className="min-h-11 rounded-xl border border-border bg-canvas px-3 text-base sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={editHogarDraft.codigo}
                        onChange={(e) =>
                          setEditHogarDraft((prev) => ({
                            ...prev,
                            codigo: e.target.value,
                          }))
                        }
                        aria-label="Editar código de familia"
                        className="min-h-11 rounded-xl border border-border bg-canvas px-3 font-mono text-base sm:col-span-3"
                      />
                      <select
                        value={editHogarDraft.planId}
                        onChange={(e) =>
                          setEditHogarDraft((prev) => ({
                            ...prev,
                            planId: e.target.value,
                          }))
                        }
                        aria-label="Editar plan"
                        className="min-h-11 rounded-xl border border-border bg-canvas px-3 text-base sm:col-span-3"
                      >
                        {planes.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({formatPen(p.precio_centimos)})
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateHogarPlatform(h.id, editHogarDraft);
                            setEditingHogarId(null);
                          }}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-primary px-2 text-xs font-bold text-primary-fg"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingHogarId(null)}
                          aria-label="Cancelar edición de familia"
                          className="flex min-h-11 w-10 items-center justify-center rounded-xl border border-border bg-canvas text-muted"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-bold text-main">
                          {h.nombre}{" "}
                          <span className="font-mono text-xs text-muted">
                            ({h.codigo})
                          </span>
                        </p>
                        <p className="text-xs text-muted">
                          Plan: {plan?.nombre ?? "—"} · Estado:{" "}
                          <strong>{h.estado}</strong> · Pago:{" "}
                          <strong>{sub?.estado_pago ?? "—"}</strong> · Usuarios:{" "}
                          <strong>{hogarUsers.length}</strong>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setExpandedUsersHogarId(
                              isUsersExpanded ? null : h.id,
                            );
                          }}
                          className="tap-press inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-canvas px-3 text-xs font-bold text-main"
                        >
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          Usuarios ({hogarUsers.length})
                          {isUsersExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>

                        {!isReadOnlySupport && (
                          <>
                            <button
                              type="button"
                              title="Activar o desactivar acceso al módulo de Listas de Mercado para este hogar"
                              onClick={() => toggleHogarCompras(h.id)}
                              className={`tap-press min-h-11 rounded-xl px-3 text-xs font-bold ${
                                comprasActivo
                                  ? "bg-primary-soft text-primary"
                                  : "bg-danger/18 text-danger"
                              }`}
                            >
                              Listas de Mercado: {comprasActivo ? "ON" : "OFF"}
                            </button>

                            {sub && sub.estado_pago === "vencido" && (
                              <button
                                type="button"
                                onClick={() =>
                                  registerPagoManual({
                                    suscripcionId: sub.id,
                                    montoCentimos:
                                      plan?.precio_centimos ?? 2900,
                                    medio: "Yape",
                                  })
                                }
                                className="tap-press inline-flex min-h-11 items-center gap-1 rounded-xl bg-secondary px-3 text-xs font-bold text-secondary-fg"
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                Registrar pago Yape
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setHogarEstado(
                                  h.id,
                                  h.estado === "suspendido"
                                    ? "activo"
                                    : "suspendido",
                                )
                              }
                              className="tap-press min-h-11 rounded-xl border border-border px-3 text-xs font-bold"
                            >
                              {h.estado === "suspendido"
                                ? "Reactivar"
                                : "Suspender"}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingHogarId(h.id);
                                setEditHogarDraft({
                                  nombre: h.nombre,
                                  codigo: h.codigo,
                                  planId: sub?.plan_id ?? planes[0]?.id ?? "",
                                });
                              }}
                              aria-label={`Editar familia ${h.nombre}`}
                              title="Editar familia"
                              className="tap-press flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted hover:bg-primary-soft hover:text-primary"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDeletingHogar({ id: h.id, nombre: h.nombre })
                              }
                              aria-label={`Eliminar familia ${h.nombre}`}
                              title="Eliminar familia"
                              className="tap-press flex h-9 w-9 items-center justify-center rounded-xl border border-border text-muted hover:bg-danger/18 hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Panel expandible de usuarios de esta familia */}
                  {isUsersExpanded && (
                    <div className="mt-4 space-y-3 border-t border-border pt-4">
                      {!isReadOnlySupport && (
                        <div className="grid gap-2 rounded-xl border border-border bg-canvas p-3 sm:grid-cols-12">
                          <input
                            type="text"
                            placeholder="Nombre completo"
                            value={newUserDraft.nombre}
                            onChange={(e) =>
                              setNewUserDraft((prev) => ({
                                ...prev,
                                nombre: e.target.value,
                              }))
                            }
                            className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-4"
                          />
                          <input
                            type="email"
                            placeholder="correo@ejemplo.com"
                            value={newUserDraft.correo}
                            onChange={(e) =>
                              setNewUserDraft((prev) => ({
                                ...prev,
                                correo: e.target.value,
                              }))
                            }
                            className="min-h-11 rounded-xl border border-border bg-card px-3 text-base sm:col-span-4"
                          />
                          <select
                            value={newUserDraft.rol}
                            onChange={(e) =>
                              setNewUserDraft((prev) => ({
                                ...prev,
                                rol: e.target.value as RolHogar,
                              }))
                            }
                            aria-label="Rol del nuevo usuario"
                            className="min-h-11 rounded-xl border border-border bg-card px-2.5 text-base sm:col-span-2"
                          >
                            <option value="solicitante">Solicitante</option>
                            <option value="comprador">Comprador</option>
                            <option value="propietario">Propietario</option>
                          </select>
                          <button
                            type="button"
                            disabled={
                              !newUserDraft.nombre.trim() ||
                              !newUserDraft.correo.trim()
                            }
                            onClick={() => {
                              const res = addUsuarioPlatform({
                                hogarId: h.id,
                                ...newUserDraft,
                              });
                              if (!res.ok) {
                                setFeedback(res.error ?? null);
                                return;
                              }
                              setFeedback(null);
                              setNewUserDraft({
                                nombre: "",
                                correo: "",
                                rol: "solicitante",
                              });
                            }}
                            className="tap-press flex min-h-11 items-center justify-center gap-1 rounded-xl bg-primary px-3 text-xs font-bold text-primary-fg disabled:opacity-50 sm:col-span-2"
                          >
                            <UserPlus className="h-3.5 w-3.5" />
                            Agregar
                          </button>
                        </div>
                      )}

                      {hogarUsers.length === 0 ? (
                        <p className="text-xs text-muted">
                          Esta familia no tiene usuarios registrados.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {hogarUsers.map((u) => {
                            const isEditingUser = editingUserId === u.id;
                            if (isEditingUser) {
                              return (
                                <div
                                  key={u.id}
                                  className="grid gap-2 rounded-xl border border-primary/40 bg-primary-soft/30 p-2.5 sm:grid-cols-12"
                                >
                                  <input
                                    type="text"
                                    value={editUserDraft.nombre}
                                    onChange={(e) =>
                                      setEditUserDraft((prev) => ({
                                        ...prev,
                                        nombre: e.target.value,
                                      }))
                                    }
                                    aria-label="Editar nombre usuario"
                                    className="min-h-11 rounded-lg border border-border bg-card px-2.5 text-base sm:col-span-3"
                                  />
                                  <input
                                    type="email"
                                    value={editUserDraft.correo}
                                    onChange={(e) =>
                                      setEditUserDraft((prev) => ({
                                        ...prev,
                                        correo: e.target.value,
                                      }))
                                    }
                                    aria-label="Editar correo usuario"
                                    className="min-h-11 rounded-lg border border-border bg-card px-2.5 text-base sm:col-span-4"
                                  />
                                  <select
                                    value={editUserDraft.rol}
                                    onChange={(e) =>
                                      setEditUserDraft((prev) => ({
                                        ...prev,
                                        rol: e.target.value as RolHogar,
                                      }))
                                    }
                                    aria-label="Editar rol usuario"
                                    className="min-h-11 rounded-lg border border-border bg-card px-2 text-base sm:col-span-2"
                                  >
                                    <option value="solicitante">
                                      Solicitante
                                    </option>
                                    <option value="comprador">Comprador</option>
                                    <option value="propietario">
                                      Propietario
                                    </option>
                                  </select>
                                  <label className="flex items-center gap-1.5 text-xs font-semibold text-main sm:col-span-1">
                                    <input
                                      type="checkbox"
                                      checked={editUserDraft.activo}
                                      onChange={(e) =>
                                        setEditUserDraft((prev) => ({
                                          ...prev,
                                          activo: e.target.checked,
                                        }))
                                      }
                                    />
                                    Activo
                                  </label>
                                  <div className="flex gap-1 sm:col-span-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const res = updateUsuarioPlatform(
                                          u.id,
                                          editUserDraft,
                                        );
                                        if (!res.ok) {
                                          setFeedback(res.error ?? null);
                                          return;
                                        }
                                        setFeedback(null);
                                        setEditingUserId(null);
                                      }}
                                      className="flex min-h-11 flex-1 items-center justify-center rounded-lg bg-primary px-2 text-base font-bold text-primary-fg"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingUserId(null)}
                                      aria-label="Cancelar"
                                      className="flex min-h-11 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={u.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-canvas px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-main">
                                    {u.nombre}{" "}
                                    <span className="font-mono font-normal text-muted">
                                      ({u.usuario})
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-muted">
                                    Rol: <strong>{u.rol}</strong> ·{" "}
                                    {u.activo ? "Activo" : "Desactivado"}
                                  </p>
                                </div>
                                {!isReadOnlySupport && (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setFeedback(null);
                                        setEditingUserId(u.id);
                                        setEditUserDraft({
                                          nombre: u.nombre,
                                          correo: u.usuario,
                                          rol: u.rol,
                                          activo: u.activo,
                                        });
                                      }}
                                      aria-label={`Editar usuario ${u.nombre}`}
                                      className="rounded-lg p-1.5 text-muted hover:bg-primary-soft hover:text-primary"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteUsuarioPlatform(u.id)
                                      }
                                      aria-label={`Eliminar usuario ${u.nombre}`}
                                      className="rounded-lg p-1.5 text-muted hover:bg-danger/18 hover:text-danger"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Auditoría */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-sm font-extrabold text-main">
            <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            Registro de auditoría
          </h2>
          <div className="space-y-1.5 text-xs text-muted">
            {auditoria.map((a) => (
              <p key={a.id}>
                <span className="font-mono font-semibold text-main">
                  {a.accion}
                </span>{" "}
                · {a.hogar_nombre ?? "Sistema"} — {a.detalle}
              </p>
            ))}
          </div>
        </section>
      </main>

      {/* Modal confirmar eliminación de familia */}
      {deletingHogar && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="card-ui w-full max-w-sm p-5">
            <h3 className="font-display text-lg font-extrabold text-main">
              ¿Eliminar familia?
            </h3>
            <p className="mt-1 text-xs text-muted">
              Se eliminará{" "}
              <span className="font-bold text-main">
                {deletingHogar.nombre}
              </span>{" "}
              junto con todos sus usuarios y listas. Esta acción no se puede
              deshacer.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingHogar(null)}
                className="min-h-11 rounded-xl border border-border px-4 text-xs font-bold text-muted hover:text-main"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteHogarPlatform(deletingHogar.id);
                  setDeletingHogar(null);
                }}
                className="min-h-11 rounded-xl bg-danger px-4 font-display text-xs font-semibold text-white"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
