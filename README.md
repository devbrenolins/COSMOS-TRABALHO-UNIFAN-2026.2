# COSMOS

**Explore o universo através de imagens reais das missões e observatórios da NASA.**

**Site publicado:** https://cosmos-galeria-nasa.vercel.app

COSMOS é uma aplicação web estática para pesquisar e visualizar o acervo público da
[NASA Image and Video Library](https://images.nasa.gov/). Os resultados são buscados em
tempo real e apresentados em uma galeria responsiva, com detalhes de cada imagem.

## Funcionalidades

- Pesquisa por palavra-chave (botão ou tecla Enter), com validação de campo vazio.
- Categorias rápidas (Nebulosas, Galáxias, Marte, Lua, Terra, Buracos negros, Júpiter, Saturno) com estado ativo acessível (`aria-pressed`).
- Pesquisa inicial automática ("nebula") com dados reais.
- Cards gerados dinamicamente: imagem, título, data e descrição resumida.
- Modal de detalhes (`<dialog>` nativo): imagem ampliada, descrição completa, data, autoria, centro NASA, NASA ID e link para a imagem original. Fecha com Esc, botão ou clique fora; devolve o foco ao card de origem; o fundo fica inerte.
- Botão "Carregar mais" que acrescenta a próxima página, desabilitado durante a requisição e substituído por mensagem no fim dos resultados.
- Estados de carregamento (skeletons + mensagem), nenhum resultado, falha de conexão, erro HTTP, resposta inválida e imagem indisponível (placeholder local), com ação "Tentar novamente".
- Acessibilidade: HTML semântico, link "pular para resultados", foco visível, `aria-live` para status, `prefers-reduced-motion`.
- Layout responsivo testado em 320, 375, 768, 1024 e 1440 px.

## Tecnologias

HTML5 semântico · CSS3 (Grid, Flexbox, custom properties, media queries) · JavaScript ES6+ (módulos `import/export`, `fetch`, `async/await`, `AbortController`) · Git/GitHub · GitHub Pages.

Sem frameworks, sem dependências npm, sem backend.

## API

`GET https://images-api.nasa.gov/search?q={termo}&media_type=image&page={n}&page_size=24`

Pública e sem chave de autenticação. Campos usados: `collection.items[].data[0]` (`title`,
`description`, `date_created`, `nasa_id`, `photographer`/`secondary_creator`, `center`) e
`collection.items[].links[]` (miniatura, versão média e original). Todos os campos são
validados antes do uso; URLs de imagem só são aceitas de domínios da NASA via HTTPS.

## Estrutura

```
├── index.html
├── css/
│   ├── styles.css        # tokens, base e componentes
│   └── responsive.css    # breakpoints
├── js/
│   ├── main.js           # inicialização, eventos e fluxo
│   ├── api/nasa.js       # requisições e normalização da resposta
│   ├── ui/render.js      # criação dos cards
│   ├── ui/modal.js       # modal de detalhes
│   ├── ui/states.js      # loading, vazio, erro, carregar mais
│   └── utils/helpers.js  # funções reutilizáveis
├── assets/
│   ├── images/placeholder.svg
│   └── icons/favicon.svg
└── .github/workflows/pages.yml
```

## Executar localmente

Módulos ES exigem um servidor HTTP (não abra o `index.html` direto pelo sistema de arquivos):

```bash
python3 -m http.server 8080
# ou: npx serve .
```

Acesse `http://localhost:8080`.

## Publicar na Vercel

O site está publicado na Vercel como projeto estático (sem framework e sem build).
Para publicar uma cópia: importe o repositório em **vercel.com/new**, escolha
**Framework Preset: Other** e mantenha build e output vazios.

## Publicar no GitHub Pages (alternativa)

1. No repositório: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Faça push para a branch `main`. O workflow `pages.yml` publica o site (ou execute-o manualmente em **Actions**).
3. O endereço fica em `https://<usuário>.github.io/<repositório>/`. Todos os caminhos são relativos, então o site funciona nesse subdiretório.

Alternativa sem Actions: **Source: Deploy from a branch → main / (root)**.

## Créditos

Imagens e dados: NASA Image and Video Library. O uso de material da NASA segue as
[diretrizes de mídia da NASA](https://www.nasa.gov/nasa-brand-center/images-and-media/).
COSMOS não é afiliado nem endossado pela NASA.
