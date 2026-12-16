import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { trpc } from "./lib/trpc";
import { cx } from "./components/ui";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import CrmPage from "./pages/CrmPage";
import TasksPage from "./pages/TasksPage";
import CompaniesPage from "./pages/CompaniesPage";
import CompanyPage from "./pages/CompanyPage";
import ContactsPage from "./pages/ContactsPage";
import ClassesPage from "./pages/ClassesPage";
import ClassPage from "./pages/ClassPage";
import SessionPage from "./pages/SessionPage";
import ChecklistPage from "./pages/ChecklistPage";
import SettingsPage from "./pages/SettingsPage";
import LibraryPage from "./pages/LibraryPage";
import SignupPage from "./pages/SignupPage";
import ContactPage from "./pages/ContactPage";

const NAV = [
  { group: "Comercial", items: [
    { to: "/", label: "Painel", end: true },
    { to: "/crm", label: "Funil" },
    { to: "/tarefas", label: "Tarefas" },
    { to: "/empresas", label: "Empresas" },
    { to: "/contatos", label: "Contatos" },
  ] },
  { group: "Treinamentos", items: [
    { to: "/turmas", label: "Turmas" },
    { to: "/checklist", label: "Checklists" },
    { to: "/biblioteca", label: "Biblioteca" },
  ] },
  { group: "", items: [{ to: "/configuracoes", label: "Configurações" }] },
];

export default function App() {
  // A ficha de inscrição é pública: não passa pelo login.
  if (useLocation().pathname.startsWith("/inscricao/")) return <Routes><Route path="/inscricao/:token" element={<SignupPage />} /></Routes>;
  return <Gestor />;
}

function Gestor() {
  const me = trpc.auth.me.useQuery();
  const utils = trpc.useUtils();
  const logout = trpc.auth.logout.useMutation({ onSuccess: () => utils.auth.me.invalidate() });

  if (me.isLoading) return <div className="h-full grid place-items-center text-gray-1">Carregando…</div>;
  if (!me.data) return <LoginPage />;

  return (
    <div className="flex h-full">
      <aside className="w-[232px] shrink-0 bg-ink text-white flex flex-col px-4 py-6">
        <img src="/logo-branco.png" alt="Cegente" className="h-7 w-auto self-start ml-2 mb-8" />
        <nav className="flex-1 space-y-6 overflow-y-auto">
          {NAV.map((g) => (
            <div key={g.group || "x"}>
              {g.group && <div className="text-[11px] uppercase tracking-wider text-white/40 px-3 mb-2">{g.group}</div>}
              <div className="space-y-0.5">
                {g.items.map((it) => (
                  <NavLink
                    key={it.to}
                    to={it.to}
                    end={"end" in it ? it.end : false}
                    className={({ isActive }) => cx("block rounded-full px-3 py-2 text-[14px] font-display font-medium transition", isActive ? "bg-blue text-white" : "text-white/70 hover:text-white hover:bg-white/5")}
                  >
                    {it.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-white/10 pt-4 px-2">
          <div className="text-sm font-display">{me.data.name}</div>
          <button onClick={() => logout.mutate()} className="text-[12px] text-white/50 hover:text-white cursor-pointer">Sair</button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[1400px] mx-auto px-8 py-8">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/crm" element={<CrmPage />} />
            <Route path="/tarefas" element={<TasksPage />} />
            <Route path="/empresas" element={<CompaniesPage />} />
            <Route path="/empresas/:id" element={<CompanyPage />} />
            <Route path="/contatos" element={<ContactsPage />} />
            <Route path="/contatos/:id" element={<ContactPage />} />
            <Route path="/turmas" element={<ClassesPage />} />
            <Route path="/turmas/:id" element={<ClassPage />} />
            <Route path="/encontros/:id" element={<SessionPage />} />
            <Route path="/checklist" element={<ChecklistPage />} />
            <Route path="/biblioteca" element={<LibraryPage />} />
            <Route path="/configuracoes" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}
