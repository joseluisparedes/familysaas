import { UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { MemberBadge } from "@/components/MemberBadge";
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
      <form onSubmit={handleCreate} className="card-ui">
        <h1 className="font-display text-lg font-extrabold text-main">
          Accesos
        </h1>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-4">
          <input
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Nombre completo"
            className="input-ui px-3 text-base"
            required
          />
          <input
            type="email"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="correo@ejemplo.com"
            className="input-ui px-3 text-base"
            required
          />
          <select
            value={rol}
            onChange={(e) => setRol(e.target.value as RolHogar)}
            className="input-ui px-3 text-base"
          >
            <option value="solicitante">Solicitante (ayudante)</option>
            <option value="comprador">Comprador</option>
            <option value="propietario">Propietario</option>
          </select>
          <button
            type="submit"
            className="tap-press btn-primary-ui flex items-center justify-center gap-1.5 px-4 text-sm"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Crear usuario
          </button>
        </div>
        {feedback && (
          <p className="alert-danger-ui mt-2.5 rounded-xl px-3 py-2 text-xs font-semibold">
            {feedback}
          </p>
        )}
      </form>

      <div className="space-y-2">
        {usuarios.map((u) => (
          <div
            key={u.id}
            className="card-ui flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <MemberBadge name={u.nombre} identifier={u.id} />
                <span className="font-mono text-xs text-muted">
                  {u.usuario}
                </span>
              </div>
              <p className="text-xs text-muted">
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
                className="input-ui px-3 text-base font-semibold"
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
                className="tap-press min-h-11 rounded-xl border border-border px-3 text-xs font-semibold text-main hover:bg-surface-alt"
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
