"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        router.push("/");
        router.refresh();
      } else {
        const data = await res.json();
        setError(data.error || "Error al iniciar sesión");
      }
    } catch {
      setError("Error de conexión");
    }

    setLoading(false);
  }

  return (
    <div className="min-h-dvh min-h-screen flex flex-col items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm space-y-8">
        {/* Logo */}
        <div className="text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon-512.png"
            alt="Planner"
            className="w-24 h-24 mx-auto rounded-3xl shadow-lg shadow-accent/20"
            draggable={false}
          />
          <h1 className="mt-5 font-mono text-2xl font-bold text-accent tracking-widest">
            WAR ROOM
          </h1>
          <p className="text-sm text-muted-foreground mt-1.5">
            Acceso restringido
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-destructive/10 border border-destructive/30 text-destructive text-sm px-4 py-3 rounded-xl text-center">
              {error}
            </div>
          )}

          <div className="space-y-3">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              required
              autoComplete="email"
              autoFocus
              className={cn(
                "w-full bg-muted border border-border rounded-xl px-4 py-3.5",
                "text-base md:text-sm text-foreground placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50",
                "transition-all font-mono"
              )}
            />

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              required
              autoComplete="current-password"
              className={cn(
                "w-full bg-muted border border-border rounded-xl px-4 py-3.5",
                "text-base md:text-sm text-foreground placeholder:text-muted-foreground",
                "focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50",
                "transition-all font-mono"
              )}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !email || !password}
            className={cn(
              "w-full bg-accent text-background py-3.5 rounded-xl font-medium text-sm",
              "active:bg-accent/80 md:hover:bg-accent/90",
              "disabled:opacity-40 disabled:cursor-not-allowed",
              "transition-colors flex items-center justify-center gap-2"
            )}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Ingresando...
              </>
            ) : (
              "Ingresar"
            )}
          </button>
        </form>

        {/* Footer */}
        <p className="text-center text-[10px] font-mono text-muted-foreground/40 uppercase tracking-wider">
          Planner v0.9 — War Room MVP
        </p>
      </div>
    </div>
  );
}
