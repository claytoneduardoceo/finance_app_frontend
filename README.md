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

No desktop, a seta junto ao menu lateral permite ocultá-lo e reexibi-lo. Em telas menores, a navegação continua disponível pelo menu móvel.

## Notificações e logs

O botão quadrado **Logs** em Notificações abre uma página completa, separada das configurações. Os registros são agrupados pela data de recebimento no fuso de São Paulo; filtros permitem buscar o conteúdo original e selecionar período, status, origem, tipo de envio e resultado da ingestão. Clique na linha para expandir a requisição, o hash, as notas e o histórico de reprocessamentos.

Os grupos de logs usam a linha de conexão entre datas e os separadores sutis de Movimentações. Os filtros de período exibem o rótulo dentro do controle; ao selecionar uma data, mostram `Desde DD/MM/AAAA` ou `Até DD/MM/AAAA`. O botão **Limpar filtros**, ao lado de **Notificações** no cabeçalho, limpa a busca e os filtros e retorna à primeira página.

**Reprocessar** usa o mesmo evento e log, sem criar outro registro de ingestão nem desfazer movimentações existentes. As validações atuais continuam valendo, inclusive duplicidade. Conteúdo expirado e conflitos de idempotência não podem ser reprocessados. **Simulador** está disponível nas configurações também em produção, para usuários autorizados pela integração de IA; as entradas simuladas são reais e podem gerar movimentações e pagamentos.

## Versões e notas de atualização

Antes de publicar uma nova versão do frontend, adicione uma entrada no início de `public/changelog.json`, mantendo as versões anteriores. A nova entrada deve ter `sequence` inteiro maior que o da versão anterior, `version` única, `date` no formato `AAAA-MM-DD` e seções com título e lista de alterações. Cada seção pode informar `type` como `feature`, `fix`, `visual` ou `improvement` para exibir o ícone correspondente em suas alterações. O build valida o arquivo e incorpora a versão em execução.

O aplicativo consulta o arquivo publicado a cada minuto enquanto a página está ativa e ao voltar para ela, sem usar o cache do PWA. A bolinha indica novidades ainda não lidas pela conta; abrir o histórico registra a leitura no perfil, sincronizando entre dispositivos. Sem sessão, o histórico continua acessível, mas a leitura não é salva. A versão em uso só muda após atualizar a página; a atualização do PWA exige confirmação para não interromper formulários automaticamente. A publicação das notas ocorre no deploy do frontend, não no início do deploy nem automaticamente após alterações apenas no backend.

## Fluxo de Caixa

O demonstrativo da competência fica ao final da tela e acompanha o mês selecionado. No primeiro mês, parte da abertura definida em Finanças → Competência; nos seguintes, carrega apenas déficits anteriores. Benefícios não entram na competência financeira. Compras de cartão são agrupadas pela data de vencimento da fatura e consideradas pelo valor integral, inclusive quando já baixadas. Outras movimentações seguem sua competência cadastrada; quando o vencimento pertence a outro mês, aparecem no primeiro dia. A coluna de conta mostra o saldo passado ao fim do dia, o saldo atual e projeções futuras. As movimentações em conta são detalhadas separadamente e não são somadas novamente à competência.

No cadastro, escolha o mês inicial do controle. Para contas existentes, o mês já definido é preservado. Em Finanças → Competência, informe e revise manualmente a abertura do primeiro mês: concilie o saldo inicial das contas com receitas e despesas anteriores para não contá-las duas vezes. A abertura não altera contas ou lançamentos importados, e não deve ser interpretada como saldo disponível.

Em Compromissos, contas recorrentes no crédito continuam visíveis no mês da data original da ocorrência, mesmo quando a fatura vence em outro mês. Compras parceladas e assinaturas no crédito aparecem somente na fatura. A fatura permanece como item separado na data de vencimento e é a única que conta no total previsto, evitando duplicidade. A cobrança prevista pode ser confirmada no card ou por uma notificação conciliada, concluindo o compromisso sem quitar a fatura nem gerar saída bancária. Uma confirmação manual pode ser desfeita enquanto não houver notificação conciliada ou pagamento de fatura associado.

As confirmações de cobranças no crédito também são incluídas ao exportar os lançamentos, inclusive quando a conciliação ocorreu antes dessa funcionalidade.

## Extrato e exibição

O botão **Exportar CSV** na fatura selecionada ou em seus detalhes baixa as compras que compõem seus totais, inclusive em faturas arquivadas, sem incluir itens cancelados/removidos. O arquivo contém instituição, cartão, referência, fechamento, vencimento, data da compra, descrição, categoria, grupo, parcela, valor, valor quitado e restante. Usa UTF-8 com BOM, separador `;`, vírgula decimal e proteção contra fórmulas em células, para abertura em planilhas. A exportação é local e não altera dados.

Nas faturas ativas, clique no nome da compra para abrir o editor em modal. Compras parceladas e recorrentes abrem a ocorrência selecionada, com opção de acessar a recorrência completa. As ações de mover e remover permanecem independentes; as validações de pagamentos continuam valendo.

Na edição de uma compra de fatura, é possível reduzir o valor preservando pagamentos bancários: quando necessário, o excedente é realocado para outros itens pendentes da mesma fatura, desde que haja saldo suficiente. Também é possível cadastrar, em Movimentações, uma saída avulsa no crédito com valor negativo; ela aparece na fatura e reduz o saldo, sem criar baixa ou saída bancária. Esse ajuste negativo só é permitido em faturas sem pagamentos registrados e sem deixar o total líquido negativo.

Compras de cartão cadastradas incorretamente podem ser removidas pelo ícone de lixeira nos itens da fatura ou pela ação **Remover lançamento incorreto** no editor de Movimentações. A confirmação consulta os vínculos, mostra a redução do total e do valor quitado e exige um motivo. A ação remove somente a ocorrência dos totais e relatórios ativos, preserva as baixas históricas sem impacto bancário e não cria estorno. Pagamentos reais vinculados ao item ou à fatura bloqueiam a correção. Em Movimentações, **Remoções por correção** permite consultar o motivo e restaurar cada lançamento; alterações posteriores ou novos pagamentos reais exigem revisão antes da restauração.

Na tela Benefícios, o botão **+** abre o modal de nova movimentação com a conta de benefícios exibida já selecionada. Ao salvar, os saldos e o extrato são atualizados.

O card Todas reúne os saldos e lançamentos das contas bancárias ativas, exceto benefícios. Transferências internas aparecem nas duas pontas quando registradas em ambas as contas. Contas ocultas do seletor continuam incluídas em Todas.

Pagamentos de faturas aparecem na conta usada para o pagamento e no extrato unificado. Pagamentos registrados sem impacto no saldo são identificados; o saldo considera apenas as liquidações que efetivamente o alteram.

No extrato Todas, faturas pendentes com vencimento futuro também aparecem como previsões e reduzem o saldo projetado, sem presumir a conta de pagamento. Períodos personalizados são exibidos em ordem cronológica.

Em Finanças, a seção Exibição controla separadamente quais contas aparecem em Faturas, Extrato e Orçamento. A opção de Orçamento utiliza a mesma configuração de visibilidade dos cartões já disponível na conta de crédito e no Gantt. Ocultar uma conta não altera seus lançamentos ou saldos.

## Orçamento

O Orçamento está disponível em computadores desktop; em dispositivos móveis e tablets, o menu permanece visível com a explicação da restrição. A identificação depende das informações fornecidas pelo navegador.

O resumo de hoje aparece acima do Gantt com o saldo do orçamento, os saldos de benefícios e as origens financeiras sugeridas; o saldo da conta de benefício e o valor efetivamente disponível no orçamento são mostrados separadamente.

O card Reservas permite consultar os valores da configuração anterior para os meses do planejamento. Esses valores ainda não estão ativos no Orçamento atual e não reduzem o saldo disponível; a nova configuração de reservas ainda não está disponível.

No Gantt, abra as configurações no canto superior esquerdo para mostrar os controles dos cartões. Arraste a alça ao lado de um cartão para definir sua prioridade ou use Alt + seta para cima/baixo. O ícone de visibilidade altera diretamente a opção "Visível em Orçamento" da conta de crédito; os cartões ocultos aparecem em cinza somente nesse modo e podem ser reexibidos pelo mesmo controle. Contas de crédito desativadas permanecem desativadas. A ordem é salva por usuário e também define a ordem visual dos cartões. A preferência atua quando mais de um cartão consegue atender à alocação, sem comprometer as regras, a viabilidade ou aumentar o número de cartões ou alocações. Orçamentos já salvos não são alterados ao reordenar; a nova ordem é considerada ao criar ou editar um orçamento. Se não houver preferência salva, permanece o critério anterior.

## Orçamento de benefícios

As contas de benefícios ativas aparecem abaixo dos cartões no Gantt de Orçamento. As barras mudam de segmento quando o saldo projetado muda, e as recargas previstas ficam marcadas na data de entrada.

Clique nas datas de início e fim, ou ajuste as alças da seleção. O editor com slider abre junto da barra selecionada, como no orçamento unificado. Pelo teclado, use a seta para baixo na linha selecionada para entrar no editor e as setas esquerda/direita nas alças para ajustar o período. O valor fica limitado ao saldo previsto da própria conta até o fim do período; não usa saldo nem crédito do orçamento financeiro.

Um orçamento que atravessa ciclos de saldo continua sendo único, mas aparece dividido em blocos de liberação. Cada bloco mostra a parcela adicional disponível a partir daquele intervalo, respeitando o saldo projetado; o editor detalha também o total acumulado. O valor não gasto permanece disponível nos blocos seguintes. As liberações são recalculadas pela projeção, sem antecipar recargas nem ultrapassar o total definido.

## Widgets

A seção Widgets fica abaixo do Gantt e começa recolhida; expanda-a para carregar a prévia dos widgets do celular. A sincronização dos dados de hoje continua ativa enquanto a seção está recolhida. O widget grande soma o dinheiro, o crédito e os benefícios utilizáveis, sem duplicar o orçamento compartilhado entre cartões. Uma faixa financeira reúne dinheiro e crédito disponíveis na data, detalhando cada origem autorizada e o fechamento das faturas; contas de benefícios continuam em faixas separadas. Nas contas de benefícios, o saldo da conta aparece destacado e o valor disponível no orçamento aparece separadamente. O gráfico central mostra o percentual usado do orçamento, quando há dados disponíveis. Os componentes ficam em `src/features/widgets`, e o cálculo das faixas em `widget-model.ts` precisa permanecer igual ao da função `widget-data` do Supabase.

O calendário da prévia permite consultar datas futuras disponíveis no Gantt. A simulação usa as projeções e movimentações conhecidas, sem supor novas compras, e não altera o snapshot enviado ao celular.

Ao abrir a página, o app salva um snapshot desses dados em `widget_snapshots`. Em **Conectar celular** é possível copiar o endereço do endpoint e criar ou revogar tokens somente leitura (`fw_…`), exibidos uma única vez.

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
