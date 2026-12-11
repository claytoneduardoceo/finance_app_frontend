# Instruções para agentes de IA

Estas instruções se aplicam ao frontend. Preserve-as ao implementar ou alterar funcionalidades.

## Componentes e organização

- Crie controles de interface reutilizáveis e componha as telas a partir deles. Não implemente inputs, botões, seletores, menus ou outros controles diretamente em páginas ou funcionalidades quando puder usar ou criar um componente compartilhado.
- Antes de criar um componente, verifique se já existe um equivalente em `src/components/ui` ou em outra área compartilhada. Reutilize-o ou amplie-o quando apropriado, mantendo aparência e comportamento consistentes.
- Mantenha páginas, componentes, hooks, tipos e integrações em arquivos separados e com responsabilidades claras. Não agrupe múltiplas páginas ou funcionalidades não relacionadas no mesmo arquivo.
- Prefira componentes pequenos, isolados e reutilizáveis. Coloque componentes específicos de uma funcionalidade junto à própria funcionalidade; mantenha em `src/components/ui` apenas os componentes compartilhados.

## Tema e identidade visual

- Use cinza-azulado como base, superfícies brancas no tema claro, texto azul-marinho e azul-petróleo/ciano para ações e destaques.
- Reserve verde para indicar valores positivos e vermelho para valores negativos. Não use essas cores como substitutas das cores primárias da interface.
- Defina cores, tipografia, raios de borda, superfícies e demais estilos globais por meio de tokens compartilhados. Prefira os tokens existentes do Tailwind em `src/index.css`; não espalhe cores ou estilos globais fixos pelos componentes.
- Implemente variantes clara e escura com os mesmos tokens semânticos. A preferência inicial deve seguir o tema do dispositivo (`prefers-color-scheme`); garanta contraste e legibilidade nos dois temas.
- Use tipografia consistente e hierarquia visual clara, definida globalmente e aplicada em toda a interface.
- Prefira bordas sutis e cantos quase quadrados, com arredondamento discreto e consistente. Evite cantos excessivamente arredondados.

## Layout e navegação

- Projete e valide os layouts para desktop, tablet e celular. Use comportamento responsivo, áreas de toque adequadas e evite rolagem horizontal ou conteúdo inacessível em telas menores.
- Trate a navegação como parte central da experiência: deixe claro onde a pessoa está e como voltar ou fechar uma ação.
- Abra fluxos de visualização, adição e edição em modais discretos, com o conteúdo ao fundo levemente opaco, em vez de navegar para uma página separada quando isso fizer sentido para o fluxo.
- Implemente modais com componentes reutilizáveis e acessíveis. Preserve foco e teclado, permita fechar de forma previsível e não descarte alterações sem aviso quando houver dados não salvos.
- Em telas pequenas, adapte os modais ao espaço disponível sem esconder ações essenciais nem prejudicar a navegação.

## Consistência e qualidade

- Siga a organização, os componentes, os tokens e as ferramentas já existentes no projeto antes de introduzir novas convenções ou dependências.
- Ao criar ou alterar UI, preserve a identidade visual e os comportamentos responsivos e acessíveis descritos acima.

## Banco de dados

- Nunca execute `supabase db reset` em nenhum ambiente.
