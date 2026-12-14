# Gestor Cegente

Sistema de gestão do Cegente. **Fase 1: CRM e gestão de treinamentos.**

## O que já faz

**Comercial**
- Funil em kanban, geral ou filtrado por formação. Arrastar muda a etapa e fica no histórico.
- Todo negócio nasce com uma **próxima ação com data**. O painel aponta negócio sem próxima ação e negócio parado há mais de 14 dias.
- Perda exige motivo (para entender o que melhorar).
- Empresas e contatos (B2B e aluno pessoa física), com histórico de negócios e alunos da empresa.
- Sugestão de **cross-sell**: formações que a empresa ainda não comprou.
- **Metas** por mês, geral e por formação, com quanto falta no painel.
- Tarefas: minhas e do time, atrasadas / hoje / próximas.

**Treinamentos**
- Turmas por formação, com vagas, vagas vendidas no CRM e alunos com nome.
- Encontros com **checklist gerado automaticamente** de um modelo, com prazos contados a partir da data do encontro (mudou a data, os prazos andam junto).
- Visão única do checklist de todos os encontros (atrasadas e a vencer).
- Presença por encontro, frequência por aluno e indicação de quem está apto ao certificado.

## Tecnologia

React + Vite + Tailwind · Express + tRPC · Drizzle + PostgreSQL · login por e-mail e senha (cookie JWT).

## Rodar local

```bash
pnpm install
cp .env.example .env            # ajuste DATABASE_URL
pnpm db:migrate
ADMIN_EMAIL=voce@exemplo.com ADMIN_PASSWORD=umasenhaforte pnpm db:seed          # cadastros base + admin
# ou, com dados fictícios para testar:
ADMIN_EMAIL=... ADMIN_PASSWORD=... pnpm db:seed --demo
pnpm dev                        # web em http://localhost:5173, API na 3000
```

Testes: `pnpm test` · tipos: `pnpm check`.

Mudou `server/schema.ts`? Rode `pnpm db:generate` e faça commit da migração em `drizzle/`.

## Deploy no Railway

1. Novo projeto → **Deploy from GitHub repo** → `gestor-cegente`.
2. Adicione um banco **PostgreSQL** no mesmo projeto.
3. No serviço do app, variáveis:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` = um texto aleatório longo
4. Gere um domínio em Settings → Networking.
5. Primeiro acesso: defina `ADMIN_EMAIL` e `ADMIN_PASSWORD` (e `SEED_DEMO=1` se quiser dados fictícios). O admin é criado no próximo deploy; depois pode apagar essas variáveis.

Migrações e cadastros base rodam sozinhos a cada deploy (`pnpm start`). O seed não duplica nada.

## Provisório, a trocar com o Cegente

- Etapas do funil (Configurações › Etapas do funil).
- Modelo de checklist dos encontros (Configurações › Modelo de checklist), a substituir pela lista feita com a Bettina.
- Preço por vaga de cada formação (Configurações › Formações).
