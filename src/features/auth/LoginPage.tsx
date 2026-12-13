import {
  ArrowLeft,
  Building2,
  ChevronRight,
  Lock,
  Moon,
  ShoppingBasket,
  Sun,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHogar } from "@/context/HogarContext";
import { useTheme } from "@/lib/theme";
import type { Hogar, UsuarioHogar } from "@/types/hogar";

export function LoginPage() {
  const { loginByUser, selectHouseholdAccount } = useHogar();
  const { theme, toggleTheme } = useTheme();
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
    <div className="relative flex min-h-screen flex-col justify-center bg-canvas px-4 py-8">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={
          theme === "dark" ? "Cambiar a modo claro" : "Cambiar a modo oscuro"
        }
        className="tap-press absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-card text-muted hover:text-main"
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-fg">
            <ShoppingBasket className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-main">
            Hogar
          </h1>
          {choices.length > 0 && (
            <p className="mt-1 text-sm text-muted">
              Elige a qué espacio deseas ingresar
            </p>
          )}
        </div>

        {choices.length > 0 ? (
          <div className="card-ui space-y-3 p-5">
            <div className="space-y-2">
              {choices.map(({ hogar, usuario: u }) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => handlePickHousehold(u.id)}
                  className="tap-press flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-border bg-canvas p-3.5 text-left hover:border-primary/50 hover:bg-primary-soft/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-fg">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-main">
                        {hogar.nombre}
                      </p>
                      <p className="truncate text-xs text-muted">
                        Rol: {u.rol} · {hogar.codigo}
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setChoices([])}
              className="tap-press flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border text-xs font-bold text-muted hover:text-main"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Volver e ingresar con otro usuario
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card-ui space-y-4 p-6">
            <div>
              <label
                htmlFor="usuario"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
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
                className="input-ui w-full px-3.5 text-base"
                required
              />
            </div>

            <div>
              <label
                htmlFor="clave"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted"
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
                className="input-ui w-full px-3.5 text-base"
                required
              />
            </div>

            {error && (
              <p className="alert-danger-ui rounded-xl px-3 py-2.5 text-xs font-semibold">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="tap-press btn-primary-ui flex w-full items-center justify-center gap-2 px-4 text-sm disabled:opacity-60"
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
