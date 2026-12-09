# Finances Evolution

Base de aplicação financeira construída com React, TypeScript e Vite. A aplicação inclui autenticação por email/senha com Supabase Auth, um dashboard protegido e as paletas Arctic Fintech, Arctic Fintech Cinza, Evergreen Ledger e Copper Horizon, todas compatíveis com os modos claro e escuro.

## Requisitos

- Node.js 22.12+ (compatível com Vite 8)
- npm
- Projeto Supabase para habilitar integrações futuras

## Desenvolvimento

```sh
npm install
Copy-Item .env.example .env.local
npm run dev
```

Preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no `.env.local`. Para Supabase local, obtenha `API_URL` e `ANON_KEY` com `npm run status -- --output env` no repositório backend. Use apenas a chave anônima no frontend; nunca use `SECRET_KEY` ou `SERVICE_ROLE_KEY`. O cliente é criado sob demanda, e o dashboard verifica a API REST ao abrir e a cada 30 segundos.

As tipagens do schema estão em `src/lib/supabase/database.types.ts`; regenere-as após mudanças de banco com `npm run gen:types` no repositório `supabase/`.

## Versões e notas de atualização

Antes de publicar uma nova versão do frontend, adicione uma entrada no início de `public/changelog.json`, mantendo as versões anteriores. A nova entrada deve ter `sequence` inteiro maior que o da versão anterior, `version` única, `date` no formato `AAAA-MM-DD` e seções com título e lista de alterações. Cada seção pode informar `type` como `feature`, `fix`, `visual` ou `improvement` para exibir o ícone correspondente em suas alterações. O build valida o arquivo e incorpora a versão em execução.

O aplicativo consulta o arquivo publicado a cada minuto enquanto a página está ativa e ao voltar para ela, sem usar o cache do PWA. A bolinha indica novidades ainda não lidas pela conta; abrir o histórico registra a leitura no perfil, sincronizando entre dispositivos. Sem sessão, o histórico continua acessível, mas a leitura não é salva. A versão em uso só muda após atualizar a página; a atualização do PWA exige confirmação para não interromper formulários automaticamente. A publicação das notas ocorre no deploy do frontend, não no início do deploy nem automaticamente após alterações apenas no backend.

## Scripts

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Verifica os tipos e gera a versão de produção |
| `npm run preview` | Serve localmente a versão de produção |
| `npm run lint` | Executa o Oxlint |
| `npm test` | Executa os testes unitários com Vitest |
| `npm run test:watch` | Executa o Vitest em modo watch |
| `npm run test:e2e` | Executa o teste de navegador com Playwright |

Para executar os testes E2E pela primeira vez, instale o navegador do Playwright:

```sh
npx playwright install chromium
```

## Organização

- `src/app`: provedores globais da aplicação
- `src/components/ui`: componentes reutilizáveis no padrão shadcn/ui
- `src/lib`: integrações e utilitários compartilhados
- `src/test`: configuração de testes
- `tests/e2e`: testes de navegador

Tailwind CSS, PWA, TanStack Query, Supabase, Dexie, React Hook Form, Zod e Recharts estão instalados e prontos para uso nas próximas etapas.
