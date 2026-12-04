# Portfólio 3D — Marcelo Olimpio

Site em three.js com percurso por scroll (ampulheta → deserto → pirâmide → corredor → salão) e painel
`/admin` para editar textos, fotos, projetos, redes sociais, certificados (PDF no livro 3D) e PDFs do portfólio.

- **Front-end:** HTML + CSS + JavaScript (módulos ES, three.js via CDN). Sem build.
- **Back-end:** `server/app.py` — Python puro (biblioteca padrão), SQLite, login com sessão.
- **Dados:** `data/portfolio.db` (banco) e `uploads/` (fotos e PDFs). Ficam fora do Git.

## Rodar no computador

```bash
python server/app.py
```

- Site: http://localhost:5173
- Painel: http://localhost:5173/admin — no primeiro acesso você cria o usuário administrador.

## Deploy no EasyPanel

1. **Criar o serviço:** no projeto do EasyPanel, *+ Service* → **App**.
2. **Fonte:** *Source* → **GitHub** → repositório `M-DEV77/portfolio2`, branch `main`.
   (Se o repositório for privado, conecte sua conta do GitHub em *Settings → GitHub* antes.)
3. **Build:** *Build* → **Dockerfile** (arquivo `Dockerfile` na raiz).
4. **Volumes** (*Advanced → Mounts*), para não perder nada a cada deploy:
   | Tipo   | Nome                | Caminho no container |
   |--------|---------------------|----------------------|
   | Volume | `portfolio-data`    | `/app/data`          |
   | Volume | `portfolio-uploads` | `/app/uploads`       |
5. **Domínio:** *Domains* → adicione seu domínio (ou o gerado pelo EasyPanel) com **porta 8080** e HTTPS ligado.
6. **Deploy.** Ao terminar, abra `https://seu-dominio/admin` e crie o administrador (só o primeiro acesso pode).

### Levar o conteúdo do computador para o servidor

1. No painel **local** (`http://localhost:5173/admin`) → aba **Conta** → **Baixar backup**.
2. No painel **do servidor** → aba **Conta** → **Restaurar backup…** → escolha o arquivo → confirme.

O backup traz textos, fotos e PDFs. Usuários e senhas não vão no backup.

### Prévia ao compartilhar o link (WhatsApp, Facebook, LinkedIn, X)

No painel → aba **Compartilhamento**: título, descrição e **Gerar imagem com minha foto**
(monta a imagem 1200×630 com a foto do Perfil, a ampulheta e o nome). O servidor coloca essas
informações no HTML com o endereço do domínio. Para testar a prévia depois do deploy:
[Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) e
[LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/) (eles também limpam o cache da prévia).

### Atualizar o site

Faça `git push` para a branch `main` e clique em **Deploy** no EasyPanel (ou ligue o *Auto Deploy*).
O banco e os envios ficam nos volumes e não são apagados.

## Variáveis de ambiente (opcionais)

| Variável            | Padrão no Docker | Para quê                 |
|---------------------|------------------|--------------------------|
| `PORT`              | `8080`           | porta do servidor        |
| `PORTFOLIO_DATA`    | `/app/data`      | pasta do banco SQLite    |
| `PORTFOLIO_UPLOADS` | `/app/uploads`   | pasta das fotos e PDFs   |

## Estrutura

```
index.html, css/, js/      site (three.js)
models/                    modelos .glb otimizados
admin/                     painel de administração
server/app.py              servidor + API + login (SQLite)
tools/                     utilitários locais (otimização de modelos)
Dockerfile                 imagem para o EasyPanel
```
