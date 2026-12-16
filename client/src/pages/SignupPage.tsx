import { useState } from "react";
import { useParams } from "react-router-dom";
import { trpc } from "../lib/trpc";
import { dateBR } from "../lib/format";
import { AREAS, CARGOS, cpfFormat, cpfValid, TERMO_TEXTO, TERMO_TITULO } from "@shared/signup";
import { Button, cx, Input, Select } from "../components/ui";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
type F = Record<"name" | "cpf" | "email" | "birthDate" | "phone" | "cep" | "street" | "complement" | "district" | "city" | "state" | "badgeName" | "social" | "company" | "area" | "areaOther" | "jobTitle" | "jobOther", string>;
const blank: F = { name: "", cpf: "", email: "", birthDate: "", phone: "", cep: "", street: "", complement: "", district: "", city: "", state: "SP", badgeName: "", social: "", company: "", area: "", areaOther: "", jobTitle: "", jobOther: "" };

function Q({ label, hint, required, children, className }: { label: string; hint?: string; required?: boolean; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <span className="block text-[14px] font-medium mb-1.5">{label}{required && <span className="text-blue"> *</span>}</span>
      {children}
      {hint && <span className="block text-[12px] text-gray-2 mt-1">{hint}</span>}
    </label>
  );
}

function Choices({ options, value, onChange, other, setOther }: { options: string[]; value: string; onChange: (v: string) => void; other: string; setOther: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[...options, "Outro"].map((o) => (
        <button type="button" key={o} onClick={() => onChange(o)} className={cx("rounded-full border px-3.5 h-9 text-[13px] cursor-pointer transition", value === o ? "bg-ink text-white border-ink" : "bg-white border-line hover:border-ink/40")}>{o}</button>
      ))}
      {value === "Outro" && <Input autoFocus placeholder="Qual?" value={other} onChange={(e) => setOther(e.target.value)} className="!w-60" />}
    </div>
  );
}

export default function SignupPage() {
  const token = useParams().token ?? "";
  const info = trpc.signup.info.useQuery({ token }, { retry: false });
  const submit = trpc.signup.submit.useMutation();
  const [f, setF] = useState<F>(blank);
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const area = f.area === "Outro" ? f.areaOther.trim() : f.area;
  const job = f.jobTitle === "Outro" ? f.jobOther.trim() : f.jobTitle;
  const missing = {
    consent: !consent, name: f.name.trim().split(/\s+/).length < 2, cpf: !cpfValid(f.cpf), email: !/^\S+@\S+\.\S+$/.test(f.email), birthDate: !f.birthDate,
    phone: f.phone.replace(/\D/g, "").length < 10, badgeName: !f.badgeName.trim(), company: !f.company.trim(), area: !area, jobTitle: !job,
  };
  const ok = !Object.values(missing).some(Boolean);
  const err = (k: keyof typeof missing) => tried && missing[k];

  const lookupCep = async (cep: string) => {
    const d = cep.replace(/\D/g, "");
    if (d.length !== 8) return;
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`).then((x) => x.json());
      if (!r.erro) setF((p) => ({ ...p, street: p.street || r.logradouro || "", district: p.district || r.bairro || "", city: p.city || r.localidade || "", state: r.uf || p.state }));
    } catch { /* sem internet ou ViaCEP fora: a pessoa digita */ }
  };

  const send = () => {
    setTried(true);
    if (!ok) return;
    submit.mutate({ token, consent: true, name: f.name, cpf: f.cpf, email: f.email, birthDate: f.birthDate, phone: f.phone, cep: f.cep, street: f.street, complement: f.complement, district: f.district, city: f.city, state: f.state, badgeName: f.badgeName, social: f.social, company: f.company, area, jobTitle: job });
  };

  return (
    <div className="min-h-full bg-paper">
      <header className="bg-ink text-white">
        <div className="max-w-2xl mx-auto px-6 py-8">
          <img src="/logo-branco.png" alt="Cegente" className="h-7 w-auto mb-8" />
          <div className="text-[12px] uppercase tracking-[0.14em] text-white/50 mb-2">Ficha de inscrição</div>
          <h1 className="text-[34px] leading-[1.05] font-display font-semibold">{info.data?.productName ?? (info.isError ? "Link inválido" : "Carregando…")}</h1>
          {info.data && <p className="text-white/70 mt-2">{info.data.name}{info.data.startDate && ` · início em ${dateBR(info.data.startDate, { day: "2-digit", month: "long", year: "numeric" })}`}{info.data.city && ` · ${info.data.city}`}</p>}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8">
        {info.isError && <p className="text-gray-2">Este link de inscrição não existe ou foi trocado. Fale com a equipe do Cegente.</p>}
        {info.data && !info.data.open && !submit.isSuccess && <p className="text-gray-2">As inscrições desta turma estão encerradas. Fale com a equipe do Cegente.</p>}

        {submit.isSuccess && (
          <div className="rounded-[24px] bg-white p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-blue text-white grid place-items-center text-2xl mx-auto mb-4">✓</div>
            <h2 className="text-2xl font-display font-semibold mb-2">Inscrição recebida</h2>
            <p className="text-gray-2">Obrigado, {f.name.split(" ")[0]}. Seus dados estão com a equipe do Cegente. Em breve você recebe as informações da {submit.data.className}.</p>
          </div>
        )}

        {info.data?.open && !submit.isSuccess && (
          <div className="space-y-6">
            <section className="rounded-[24px] bg-white p-6 space-y-5">
              <h2 className="text-lg font-display font-semibold">{TERMO_TITULO}</h2>
              <div className="text-[13px] text-gray-2 space-y-2">{TERMO_TEXTO.map((t) => <p key={t}>{t}</p>)}</div>
              <label className={cx("flex items-start gap-3 rounded-xl p-3 cursor-pointer", err("consent") ? "bg-bad/10" : "bg-paper")}>
                <input type="checkbox" className="accent-blue w-4 h-4 mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span className="text-[14px]">Li e concordo com os termos da Autorização para Uso de Imagem e Tratamento de Dados Pessoais. <span className="text-blue">*</span></span>
              </label>
            </section>

            <section className="rounded-[24px] bg-white p-6 grid sm:grid-cols-2 gap-5">
              <h2 className="sm:col-span-2 text-lg font-display font-semibold">Seus dados</h2>
              <Q label="Nome completo" required className="sm:col-span-2" hint={err("name") ? "Escreva nome e sobrenome." : undefined}><Input value={f.name} onChange={set("name")} autoComplete="name" /></Q>
              <Q label="CPF" required hint={err("cpf") ? "CPF inválido." : undefined}><Input inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: cpfFormat(e.target.value) })} placeholder="000.000.000-00" /></Q>
              <Q label="Data de nascimento" required hint={err("birthDate") ? "Informe a data." : undefined}><Input type="date" value={f.birthDate} onChange={set("birthDate")} /></Q>
              <Q label="E-mail" required hint={err("email") ? "E-mail inválido." : undefined}><Input type="email" value={f.email} onChange={set("email")} autoComplete="email" /></Q>
              <Q label="Celular (WhatsApp)" required hint={err("phone") ? "Informe o celular com DDD." : undefined}><Input type="tel" value={f.phone} onChange={set("phone")} placeholder="(17) 99999-9999" autoComplete="tel" /></Q>
            </section>

            <section className="rounded-[24px] bg-white p-6 grid sm:grid-cols-6 gap-5">
              <h2 className="sm:col-span-6 text-lg font-display font-semibold">Endereço residencial</h2>
              <Q label="CEP" className="sm:col-span-2"><Input inputMode="numeric" value={f.cep} onChange={set("cep")} onBlur={(e) => lookupCep(e.target.value)} placeholder="00000-000" /></Q>
              <Q label="Endereço e número" className="sm:col-span-4"><Input value={f.street} onChange={set("street")} /></Q>
              <Q label="Complemento" className="sm:col-span-2"><Input value={f.complement} onChange={set("complement")} /></Q>
              <Q label="Bairro" className="sm:col-span-4"><Input value={f.district} onChange={set("district")} /></Q>
              <Q label="Cidade" className="sm:col-span-4"><Input value={f.city} onChange={set("city")} /></Q>
              <Q label="Estado" className="sm:col-span-2"><Select value={f.state} onChange={set("state")}>{UFS.map((u) => <option key={u}>{u}</option>)}</Select></Q>
            </section>

            <section className="rounded-[24px] bg-white p-6 grid sm:grid-cols-2 gap-5">
              <h2 className="sm:col-span-2 text-lg font-display font-semibold">Trabalho e crachá</h2>
              <Q label="Empresa" required hint={err("company") ? "Informe a empresa." : "Se for autônomo, escreva Autônomo."}><Input value={f.company} onChange={set("company")} autoComplete="organization" /></Q>
              <Q label="Nome para o crachá" required hint={err("badgeName") ? "Como quer ser chamado no crachá." : "Ex.: Ana - Metaltec"}><Input value={f.badgeName} onChange={set("badgeName")} /></Q>
              <div className="sm:col-span-2"><Q label="Área de atuação" required hint={err("area") ? "Escolha uma opção." : undefined}><Choices options={AREAS} value={f.area} onChange={(v) => setF({ ...f, area: v })} other={f.areaOther} setOther={(v) => setF({ ...f, areaOther: v })} /></Q></div>
              <div className="sm:col-span-2"><Q label="Cargo" required hint={err("jobTitle") ? "Escolha uma opção." : undefined}><Choices options={CARGOS} value={f.jobTitle} onChange={(v) => setF({ ...f, jobTitle: v })} other={f.jobOther} setOther={(v) => setF({ ...f, jobOther: v })} /></Q></div>
              <Q label="Redes sociais (Instagram, LinkedIn)" className="sm:col-span-2"><Input value={f.social} onChange={set("social")} placeholder="@seuperfil" /></Q>
            </section>

            {tried && !ok && <p className="text-bad text-sm">Faltam alguns campos obrigatórios, marcados acima.</p>}
            {submit.error && <p className="text-bad text-sm">{submit.error.message}</p>}
            <Button onClick={send} disabled={submit.isPending} className="w-full !h-12 !text-[15px]">{submit.isPending ? "Enviando…" : "Enviar inscrição"}</Button>
            <p className="text-[12px] text-gray-2 text-center">Cegente Educação Corporativa</p>
          </div>
        )}
      </main>
    </div>
  );
}
