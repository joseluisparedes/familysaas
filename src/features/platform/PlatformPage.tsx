import {
  Activity,
  Building2,
  CreditCard,
  LogOut,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { formatPen } from "@/lib/exportCycle";

export function PlatformPage() {
  const {
    session,
    logout,
    hogares,
    planes,
    suscripciones,
    pagos,
    auditoria,
    hogarModulos,
    createHogarPlatform,
    setHogarEstado,
    toggleHogarCompras,
    registerPagoManual,
    runOverdueCheck,
  } = useHogar();
  const navigate = useNavigate();

  const isReadOnlySupport = session.platformPerfil === "soporte";

  const [nombreHogar, setNombreHogar] = useState("");
  const [codigoHogar, setCodigoHogar] = useState("");
  const [propNombre, setPropNombre] = useState("");
  const [propCorreo, setPropCorreo] = useState("");
  const [planId, setPlanId] = useState(planes[0]?.id ?? "");
  const [overdueMsg, setOverdueMsg] = useState<string | null>(null);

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
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-border-subtle bg-ink px-4 py-4 text-white md:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/70">
              Módulo P — Administración de Plataforma SaaS
            </p>
            <h1 className="font-display text-xl font-extrabold">
              {session.platformNombre ?? "Panel Super Admin"}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="tap-press inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/20"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Salir
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
        {/* Aviso privacidad operativa RF-P.6 */}
        <div className="flex items-center gap-2.5 rounded-2xl border border-brand/30 bg-brand-soft px-4 py-3 text-xs font-semibold text-brand">
          <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
          Aislamiento SaaS activo: las listas de compras y precios internos de
          cada familia no son visibles desde este panel.
        </div>

        {/* Indicadores globales RF-P.19 */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-border-subtle bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">
              Hogares totales
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink">
              {hogares.length}
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">
              Activos / Prueba
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold text-brand">
              {
                hogares.filter(
                  (h) => h.estado === "activo" || h.estado === "prueba",
                ).length
              }
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-surface p-4">
            <p className="text-xs font-semibold text-ink-muted">Suspendidos</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-no-encontrado">
              {hogares.filter((h) => h.estado === "suspendido").length}
            </p>
          </div>
          {!isReadOnlySupport && (
            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="text-xs font-semibold text-ink-muted">
                Ingresos registrados
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums-pen">
                {formatPen(totalIngresos)}
              </p>
            </div>
          )}
        </section>

        {/* Alta manual de hogar */}
        {!isReadOnlySupport && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs"
          >
            <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
              <Building2 className="h-4 w-4 text-brand" aria-hidden="true" />
              Alta manual de Hogar (v1)
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-6">
              <input
                type="text"
                placeholder="Nombre (ej. Familia Quispe)"
                value={nombreHogar}
                onChange={(e) => setNombreHogar(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                required
              />
              <input
                type="text"
                placeholder="Código (ej. casa-quispe)"
                value={codigoHogar}
                onChange={(e) => setCodigoHogar(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 font-mono text-sm"
                required
              />
              <input
                type="text"
                placeholder="Nombre propietario"
                value={propNombre}
                onChange={(e) => setPropNombre(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                required
              />
              <input
                type="email"
                placeholder="Correo propietario"
                value={propCorreo}
                onChange={(e) => setPropCorreo(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
                required
              />
              <select
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
                className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
              >
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} ({formatPen(p.precio_centimos)})
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="tap-press flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-white"
              >
                <Plus className="h-4 w-4" />
                Crear Hogar
              </button>
            </div>
          </form>
        )}

        {/* Listado de hogares, módulos y suscripción */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold">
              Hogares registrados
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
                className="tap-press min-h-10 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-bold text-ink"
              >
                Ejecutar suspensión por mora
              </button>
            )}
          </div>

          {overdueMsg && (
            <p className="rounded-xl bg-pendiente-soft px-3 py-2 text-xs font-semibold text-pendiente">
              {overdueMsg}
            </p>
          )}

          <div className="space-y-2.5">
            {hogares.map((h) => {
              const sub = suscripciones.find((s) => s.hogar_id === h.id);
              const plan = planes.find((p) => p.id === sub?.plan_id);
              const comprasActivo = hogarModulos[h.id] ?? true;

              return (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div>
                    <p className="font-display text-base font-bold text-ink">
                      {h.nombre}{" "}
                      <span className="font-mono text-xs text-ink-muted">
                        ({h.codigo})
                      </span>
                    </p>
                    <p className="text-xs text-ink-muted">
                      Plan: {plan?.nombre ?? "—"} · Estado:{" "}
                      <strong>{h.estado}</strong> · Pago:{" "}
                      <strong>{sub?.estado_pago ?? "—"}</strong>
                    </p>
                  </div>

                  {!isReadOnlySupport && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        title="Activar o desactivar acceso al módulo de Listas de Mercado para este hogar"
                        onClick={() => toggleHogarCompras(h.id)}
                        className={`tap-press min-h-9 rounded-xl px-3 text-xs font-bold ${
                          comprasActivo
                            ? "bg-brand-soft text-brand"
                            : "bg-no-encontrado-soft text-no-encontrado"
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
                              montoCentimos: plan?.precio_centimos ?? 2900,
                              medio: "Yape",
                            })
                          }
                          className="tap-press inline-flex min-h-9 items-center gap-1 rounded-xl bg-ink px-3 text-xs font-bold text-white"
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
                            h.estado === "suspendido" ? "activo" : "suspendido",
                          )
                        }
                        className="tap-press min-h-9 rounded-xl border border-border-subtle px-3 text-xs font-bold"
                      >
                        {h.estado === "suspendido" ? "Reactivar" : "Suspender"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Auditoría */}
        <section className="rounded-2xl border border-border-subtle bg-surface p-4">
          <h2 className="mb-2 flex items-center gap-1.5 font-display text-sm font-extrabold text-ink">
            <Activity className="h-4 w-4 text-brand" aria-hidden="true" />
            Registro de auditoría
          </h2>
          <div className="space-y-1.5 text-xs text-ink-muted">
            {auditoria.map((a) => (
              <p key={a.id}>
                <span className="font-mono font-semibold text-ink">
                  {a.accion}
                </span>{" "}
                · {a.hogar_nombre ?? "Sistema"} — {a.detalle}
              </p>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
