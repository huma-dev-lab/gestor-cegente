import { useState } from "react";
import { trpc } from "../lib/trpc";
import { Button, ErrorText, Field, Input } from "../components/ui";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const utils = trpc.useUtils();
  const login = trpc.auth.login.useMutation({ onSuccess: () => utils.auth.me.invalidate() });
  return (
    <div className="min-h-full grid lg:grid-cols-2">
      <div className="hidden lg:flex flex-col justify-between bg-ink text-white p-12">
        <img src="/logo-branco.png" alt="Cegente" className="h-8 w-auto self-start" />
        <div>
          <h1 className="text-[56px] leading-[1.02]">Gestor <span className="text-gray-1">Cegente</span></h1>
          <p className="text-white/60 mt-4 max-w-md">Funil comercial, turmas e encontros num lugar só.</p>
        </div>
        <span className="text-white/30 text-sm">movidos por evolução</span>
      </div>
      <div className="grid place-items-center p-8">
        <form
          className="w-full max-w-sm space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            login.mutate({ email, password });
          }}
        >
          <h2 className="text-2xl mb-2">Entrar</h2>
          <Field label="E-mail"><Input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Field label="Senha"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
          <ErrorText error={login.error} />
          <Button className="w-full" disabled={login.isPending}>{login.isPending ? "Entrando…" : "Entrar"}</Button>
        </form>
      </div>
    </div>
  );
}
