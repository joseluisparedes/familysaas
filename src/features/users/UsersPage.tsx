import { UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useHogar } from "@/context/HogarContext";
import type { RolHogar } from "@/types/hogar";

export function UsersPage() {
  const { usuarios, addUsuario, toggleUsuarioActivo, updateUsuarioRol } =
    useHogar();
  const [nombre, setNombre] = useState("");
  const [usuario, setUsuario] = useState("");
  const [rol, setRol] = useState<RolHogar>("solicitante");
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const res = addUsuario({ nombre, usuario, rol });
    if (!res.ok) {
      setFeedback(res.error ?? "No se pudo crear el usuario.");
      return;
    }
    setNombre("");
    setUsuario("");
    setFeedback(null);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-xs"
      >
        <h1 className="font-display text-lg font-extrabold text-ink">
          Accesos y miembros
        </h1>
        <p className="mt-0.5 text-xs text-ink-muted">
          Cada usuario se identifica de forma única con su correo electrónico.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre completo"
            className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
            required
          />
          <input
            type="email"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="correo@ejemplo.com"
            className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
            required
          />
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value as RolHogar)}
            className="min-h-11 rounded-xl border border-border-subtle bg-canvas px-3 text-sm"
          >
            <option value="solicitante">Solicitante (ayudante)</option>
            <option value="comprador">Comprador</option>
            <option value="propietario">Propietario</option>
          </select>
          <button
            type="submit"
            className="tap-press flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-bold text-white"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Crear usuario
          </button>
        </div>
        {feedback && (
          <p className="mt-2.5 rounded-xl bg-no-encontrado-soft px-3 py-2 text-xs font-semibold text-no-encontrado">
            {feedback}
          </p>
        )}
      </form>

      <div className="space-y-2">
        {usuarios.map((u) => (
          <div
            key={u.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <div>
              <p className="font-display text-sm font-bold text-ink">
                {u.nombre}{" "}
                <span className="font-mono text-xs text-ink-muted">
                  {u.usuario}
                </span>
              </p>
              <p className="text-xs text-ink-muted">
                Estado: {u.activo ? "Activo" : "Desactivado"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label={`Rol de ${u.nombre}`}
                value={u.rol}
                onChange={(e) => {
                  const res = updateUsuarioRol(
                    u.id,
                    e.target.value as RolHogar,
                  );
                  if (!res.ok) setFeedback(res.error ?? null);
                }}
                className="min-h-10 rounded-xl border border-border-subtle bg-canvas px-3 text-xs font-semibold"
              >
                <option value="solicitante">Solicitante</option>
                <option value="comprador">Comprador</option>
                <option value="propietario">Propietario</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  const res = toggleUsuarioActivo(u.id);
                  if (!res.ok) setFeedback(res.error ?? null);
                }}
                className="tap-press min-h-10 rounded-xl border border-border-subtle px-3 text-xs font-semibold"
              >
                {u.activo ? "Desactivar" : "Reactivar"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
