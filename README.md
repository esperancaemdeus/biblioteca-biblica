# Biblioteca Bíblica • site instalável

O pacote contém estudos de 66 livros, 1.189 resumos por capítulo ou salmo, 198 orações, pesquisa, roteiros temáticos, anotações e progresso de leitura. É um site estático. A mesma edição atende quem abre o link e quem instala a biblioteca pelo navegador. O pacote segue a divisão de 66 livros da edição anterior.

## Publicar de graça no GitHub Pages pelo navegador

1. No GitHub, clique em **New repository**. Dê o nome `biblioteca-biblica`, selecione **Public** e crie o repositório.
2. Extraia o ZIP no computador. No repositório, use **Add file → Upload files** (em um repositório vazio, procure **uploading an existing file**). Envie **o conteúdo** da pasta `Biblioteca_Biblica_PWA`. O arquivo `index.html` precisa ficar no mesmo nível de `catalogo.json` e `sw.js`, com as pastas `assets` e `livros` ao lado. Envie as pastas inteiras, preservando os nomes. Não envie o ZIP como único arquivo.
3. Confira se `.nojekyll` aparece no repositório. Se o seletor de arquivos ocultar esse arquivo, crie-o com **Add file → Create new file**, nome `.nojekyll`, e salve um comentário como `# Publicação estática` no conteúdo.
4. Clique em **Commit changes** para gravar os arquivos na branch `main`. Em **Settings → Pages**, selecione **Deploy from a branch**, **main**, **/(root)** e **Save**.
5. Aguarde a publicação. Em **Settings → Pages**, clique em **Visit site**. O endereço normalmente será `https://SEU-USUARIO.github.io/biblioteca-biblica/`. Compartilhe o endereço do Pages.

Documentação oficial do GitHub: [Configurar a fonte de publicação](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Instalar e testar no celular

- **Android, Chrome** — abra o endereço publicado em HTTPS. Toque em **Instalar** no site ou no menu **⋮ → Instalar aplicativo / Adicionar à tela inicial**. Confirme e abra o ícone criado.
- **iPhone, Safari** — abra o endereço, toque em **Compartilhar → Adicionar à Tela de Início** e confirme. Se o Safari oferecer **Abrir como App Web**, mantenha essa opção ligada.
- **Uso offline** — no primeiro acesso, aguarde o aviso de que a biblioteca está disponível offline. Depois, ative o modo avião e confira se consegue abrir o app e trocar de livro. A instalação e a preparação offline dependem do suporte e do espaço disponível no navegador.
- **Teste local opcional no computador** — com Python instalado, abra o Terminal na pasta do pacote e rode `python -m http.server 8000` (ou `py -m http.server 8000` no Windows). Acesse `http://localhost:8000`. Um duplo clique no HTML abre um endereço `file://`, que não serve para testar o carregamento dos estudos separados nem a instalação.

## Atualizar um estudo sem alterar os outros

1. Abra a pasta `livros` no GitHub. Para corrigir Ester, por exemplo, edite `livros/esther.json` pelo ícone de lápis. Para Mateus, edite `livros/mateus.json`.
2. Faça a mudança no campo `content`, que contém o HTML do estudo dentro de uma string JSON. Preserve as tags, os IDs de seção e os números de capítulo. Dentro da string, use `\n` para quebra de linha e `\"` para aspas duplas. Para mudanças grandes, faça uma cópia e use um editor com validação de JSON.
3. Salve com **Commit changes**. O GitHub Pages publica a nova versão no mesmo endereço; o app busca os arquivos atualizados quando volta a ser aberto online. Em **Actions**, você pode acompanhar o deploy do Pages.
4. Para atualizar **o pacote offline inteiro** junto com uma nova edição, altere o valor de `version` no início de `sw.js` (por exemplo, de `'1'` para `'2'`) no mesmo conjunto de alterações. Depois da publicação, abra a biblioteca online e aguarde. Feche as abas e o aplicativo e abra novamente para ativar a nova versão quando ela estiver pronta. Anotações e progresso ficam separados do cache dos estudos.
5. Se mudar título, número de capítulos ou IDs, atualize também a entrada correspondente em `catalogo.json`. Manter os IDs existentes preserva os links, os marcadores e as anotações associados.

## Meu estudo e próximos passos

- Marque capítulos como lidos, guarde favoritos e escreva sua anotação no cartão do capítulo. Em **Meu estudo**, acompanhe a leitura, ajuste o tamanho do texto e exporte seu backup.
- O progresso e as anotações são locais ao navegador. Para transferir para outro aparelho, **exporte** o JSON no aparelho antigo e **importe** no novo. Mantenha seu backup fora do repositório público. A importação combina os marcadores e preserva anotações já existentes.
- **Buscar em todos os estudos** pesquisa resumos, orações e referências. **Roteiros temáticos** reúne leituras sobre oração, esperança e perdão.
- O site está preparado para instalação pelo navegador. Uma publicação na Google Play, ou sincronização automática por conta, seria uma etapa separada.

## Arquivos

| Arquivo ou pasta | Função |
|---|---|
| `index.html` | Entrada do site |
| `assets/` | Estilos, código, ícones e imagens |
| `catalogo.json` | Lista, ordem e dados de navegação dos 66 livros |
| `livros/` | Um JSON por estudo |
| `manifest.webmanifest` | Nome, ícone e modo de abertura do aplicativo |
| `sw.js` | Prepara e atualiza o cache offline |

## Atualização Bíblia completa e narração • versão 2

### Para quem já publicou a versão anterior

Abra o repositório no GitHub e vá à aba **Code**. Extraia o pacote e abra a pasta `enviar-ao-github`. Use **Add file → Upload files** e arraste **os itens de dentro dessa pasta** para a área de envio. Assim, `index.html`, `biblia.json` e `sw.js` ficam na raiz. Confira também os caminhos `assets/app.js`, `assets/app.css` e `assets/leitura.js`. Clique em **Commit changes** na branch `main`. Os arquivos de mesmo nome serão atualizados. A pasta `livros`, as imagens, o manifesto e o restante do site já publicado continuam no repositório.

Acompanhe o deploy pela aba **Actions**. Quando terminar, abra seu site online e aguarde o download da nova edição offline. Se já usa o aplicativo instalado, feche as abas e o aplicativo e abra novamente para permitir a troca do cache. Use o endereço que já compartilhou.

A prévia que acompanha o pacote pode ser aberta com duplo clique. Ela usa a mesma interface e dados da edição atualizada. Deixe o HTML da prévia fora do repositório, pois ele é uma cópia autônoma para testar a atualização.

### Usar a Bíblia e a narração

- No topo do estudo, toque em **Abrir Bíblia**. Selecione livro, capítulo e versículo. Dentro dos cartões de capítulo, **Ler Bíblia** abre o texto correspondente. O leitor oferece botão para copiar o versículo com a referência e outro para voltar ao estudo.
- Use **Ouvir capítulo** no leitor para começar a partir do versículo escolhido. O versículo em leitura é destacado. Nos estudos, há botões **Ouvir resumo**, **Ouvir oração** e **Ouvir seção**.
- Durante a narração, escolha a voz e a velocidade e use **Pausar**, **Continuar** ou **Parar**. A alteração de voz ou velocidade passa a valer no trecho seguinte. Ao continuar após uma pausa, o app recomeça o trecho em que parou.
- A voz em português é fornecida pelo navegador e pelo aparelho. Alguns aparelhos usam voz online. Para narrar sem internet, teste antes uma voz local instalada. A leitura dos textos offline funciona após o cache da versão 2 ficar pronto.
- A posição no leitor e as preferências de voz são guardadas neste navegador. A atualização mantém as chaves já usadas pelos favoritos, anotações e progresso do site.
- Teste sugerido após publicar: abra **Mateus 6**, escolha o versículo **9**, toque em **Ouvir capítulo** e confira o destaque. Em seguida, volte ao estudo e ouça uma oração.

### Fonte do texto bíblico

Bíblia Livre (BLIVRE), edição Textus Receptus 2018.2.0, de fevereiro de 2018. © Diego Santos, Mario Sérgio e Marco Teles. Licença [Creative Commons Atribuição 3.0 Brasil](https://creativecommons.org/licenses/by/3.0/br/). O arquivo de origem em formato verso por linha veio da [publicação dos autores](https://github.com/blivre/BibliaLivre/releases/tag/2018.2.0). O texto foi convertido para JSON, preservando a numeração e a redação do arquivo de origem. A Bíblia do leitor e o material de estudo têm apresentações distintas.
