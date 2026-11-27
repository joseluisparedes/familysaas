import { ArrowLeft, Building2, ChevronRight, Lock, ShoppingBasket } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import type { Hogar, UsuarioHogar } from "@/types/hogar";

export function LoginPage() {
  const { loginByUser, selectHouseholdAccount } = useHogar();
  const navigate = useNavigate();

  const [usuario, setUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [choices, setChoices] = useState<
    Array<{ hogar: Hogar; usuario: UsuarioHogar }>
  >([]);

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await loginByUser(usuario, clave);
      if (!res.ok) {
        setError(res.error ?? "Error al iniciar sesión.");
        return;
      }
      if (res.isPlatform) {
        navigate("/platform");
        return;
      }
      if (res.choices && res.choices.length > 1) {
        setChoices(res.choices);
        return;
      }
      navigate("/modulos");
    } finally {
      setLoading(false);
    }
  };

  const handlePickHousehold = (usuarioHogarId: string) => {
    selectHouseholdAccount(usuarioHogarId);
    navigate("/modulos");
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-4 py-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-sm">
            <ShoppingBasket className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">
            Hogar SaaS
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {choices.length > 0
              ? "Elige a qué espacio o familia deseas ingresar"
              : "Ingresa con tu correo electrónico y contraseña"}
          </p>
        </div>

        {choices.length > 0 ? (
          <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
            <div className="space-y-2">
              {choices.map(({ hogar, usuario: u }) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handlePickHousehold(u.id)}
                  className="tap-press flex w-full items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas p-3.5 text-left hover:border-brand/50 hover:bg-brand-soft/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-ink">
                        {hogar.nombre}
                      </p>
                      <p className="truncate text-xs text-ink-muted">
                        Rol: {u.rol} · {hogar.codigo}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-muted"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setChoices([])}
              className="tap-press flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-border-subtle text-xs font-bold text-ink-muted hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Volver e ingresar con otro usuario
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-xs"
          >
            <div>
              <label
                htmlFor="usuario"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
              >
                Correo electrónico
              </label>
              <input
                id="usuario"
                type="email"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="ej. joseluis@familiaperez.pe"
                autoComplete="email"
                className="min-h-12 w-full rounded-xl border border-border-subtle bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                required
              />
            </div>

            <div>
              <label
                htmlFor="clave"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
              >
                Contraseña
              </label>
              <input
                id="clave"
                type="password"
                value={clave}
                onChange={(e) => setClave(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="min-h-12 w-full rounded-xl border border-border-subtle bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                required
              />
            </div>

            {error && (
              <p className="rounded-xl bg-no-encontrado-soft px-3 py-2 text-xs font-semibold text-no-encontrado">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="tap-press flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              {loading ? "Verificando..." : "Iniciar sesión"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
