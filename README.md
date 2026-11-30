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

## Legendas em português

A NASA publica títulos e descrições apenas em inglês. O COSMOS os traduz automaticamente
para o português no navegador, sem servidor próprio (`js/api/translate.js`):

1. **Tradutor embutido do navegador** ([Translator API](https://developer.chrome.com/docs/ai/translator-api), Chrome para computador): local, gratuito e sem limite.
2. **[MyMemory](https://mymemory.translated.net/doc/spec.php)** nos demais navegadores: gratuito, com cota diária por usuário (cerca de 5.000 caracteres/dia).
3. **Original em inglês** se nenhum estiver disponível, com aviso na tela.

Os cards aparecem imediatamente e são atualizados quando a tradução chega. O detalhe da imagem
indica "Tradução automática do inglês" e tem um botão para ver a legenda original da NASA.
As traduções ficam em cache no navegador (`localStorage`) e os textos usam o atributo `lang`
correto (`pt-BR` ou `en`) para leitores de tela.

## Experiência imersiva

- **Universo animado** (`js/scene/universe.js`, Three.js): três camadas de estrelas com temperatura de cor, faixa galáctica inclinada, nebulosas volumétricas geradas por shader (ruído fractal com distorção de domínio), poeira próxima em movimento, deriva lenta da câmera e parallax pelo mouse e pela rolagem. É arte gerada pelo próprio site, não dados científicos.
- **Transição cinematográfica**: ao abrir uma foto, ela "voa" do card até ocupar a tela (FLIP com Web Animations API), a interface recua e desfoca, a câmera do universo avança e as informações aparecem em sequência. Ao fechar, o caminho se inverte e o foco volta ao card.
- **Efeito 2.5D** (`js/ui/depth.js`): inclinação em perspectiva, luz que segue o ponteiro e poeira em parallax sobre a fotografia, sempre identificado como "Fotografia 2D original" e com botão para desligar.
- **Observatório 3D** (`js/ui/models.js`, `js/scene/model-viewer.js`): modelos GLB reais do acervo [NASA 3D Resources](https://github.com/nasa/NASA-3D-Resources) (James Webb, Hubble, Cassini-Huygens, Perseverance, Ingenuity), com rotação, zoom, botões acessíveis por teclado e ficha da missão.
- **Desempenho**: Three.js e os modelos carregam sob demanda (`import()` dinâmico); perfil de qualidade por dispositivo (partículas, resolução, octavas do shader, 30/60 FPS); pausa com a aba oculta; quadro estático com `prefers-reduced-motion`; fallback CSS quando não há WebGL ou o contexto é perdido.

## Tecnologias

HTML5 semântico · CSS3 (Grid, Flexbox, custom properties, media queries) · JavaScript ES6+ (módulos `import/export`, `fetch`, `async/await`, `AbortController`) · Git/GitHub · GitHub Pages.

Sem frameworks, sem etapa de build e sem backend. Única biblioteca: [Three.js](https://threejs.org/) r184 (licença MIT), versionada em `js/vendor/three/` e resolvida por import map, para o site funcionar sem CDN.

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
│   ├── ui/transition.js  # voo cinematográfico da foto
│   ├── ui/depth.js       # efeito 2.5D
│   ├── ui/models.js      # Observatório 3D
│   ├── scene/            # universe.js, model-viewer.js, quality.js
│   ├── data/models.js    # ficha dos modelos 3D
│   ├── utils/helpers.js  # funções reutilizáveis
│   └── vendor/three/     # Three.js + addons (GLTF, Draco, OrbitControls)
├── assets/
│   ├── models/           # GLB oficiais da NASA 3D Resources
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
Modelos 3D: NASA 3D Resources, distribuídos sem copyright, conforme as diretrizes de uso da NASA.
COSMOS não é afiliado nem endossado pela NASA.
