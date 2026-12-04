# ============================================================
#  Servidor do portfólio: site + API + painel /admin
#  Só biblioteca padrão do Python (sqlite3, http.server) — nada para instalar.
#
#  Uso (na pasta PORTFOLIO):   python server/app.py [porta]
#     site:   http://localhost:5173
#     painel: http://localhost:5173/admin   (no 1º acesso você cria o login)
#
#  Dados:   data/portfolio.db   (SQLite: usuários, sessões, conteúdo, arquivos)
#  Envios:  uploads/            (fotos e PDFs enviados pelo painel)
#
#  Variáveis de ambiente (produção / Docker / EasyPanel):
#     PORT               porta (padrão 5173; no Docker 8080)
#     PORTFOLIO_DATA     pasta do banco      (padrão ./data)
#     PORTFOLIO_UPLOADS  pasta dos envios    (padrão ./uploads)
# ============================================================
import base64, hashlib, hmac, html, http.server, json, os, re, secrets, socketserver, sqlite3, sys, threading, time
from urllib.parse import urlparse, parse_qs, unquote

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
DATA_DIR = os.path.abspath(os.environ.get('PORTFOLIO_DATA') or os.path.join(ROOT, 'data'))
UPLOAD_DIR = os.path.abspath(os.environ.get('PORTFOLIO_UPLOADS') or os.path.join(ROOT, 'uploads'))
DB_PATH = os.path.join(DATA_DIR, 'portfolio.db')
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT') or 5173)

SESSION_DAYS = 7
MAX_UPLOAD = 40 * 1024 * 1024          # 40 MB por arquivo
MAX_JSON = 2 * 1024 * 1024             # 2 MB de conteúdo
MAX_BACKUP = 300 * 1024 * 1024        # restauração de backup (com arquivos)
SECTIONS = {'profile', 'about', 'company', 'skills', 'projects', 'certificates', 'contact', 'documents', 'share', 'immersion'}
# extensões aceitas no envio e a "assinatura" dos primeiros bytes de cada tipo
UPLOAD_TYPES = {
    '.jpg': ('image/jpeg', [b'\xff\xd8\xff']), '.jpeg': ('image/jpeg', [b'\xff\xd8\xff']),
    '.png': ('image/png', [b'\x89PNG']), '.gif': ('image/gif', [b'GIF8']),
    '.webp': ('image/webp', [b'RIFF']), '.pdf': ('application/pdf', [b'%PDF']),
}
# pastas e arquivos que o site NÃO entrega (banco, código do servidor, originais)
BLOCKED = re.compile(r'^/(data|server|tools|refs|blender-mcp|\.claude)(/|$)|/\.|\.py$|\.db$|\.mjs$', re.I)

os.makedirs(DATA_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)
db_lock = threading.Lock()


# ---------------- banco ----------------
def db():
    con = sqlite3.connect(DB_PATH, timeout=10)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with db() as con:
        con.executescript('''
          CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, username TEXT UNIQUE NOT NULL,
            pass_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS content (
            section TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
          CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, path TEXT UNIQUE NOT NULL, mime TEXT NOT NULL,
            size INTEGER NOT NULL, created_at INTEGER NOT NULL);
        ''')


def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    h = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), bytes.fromhex(salt), 240_000).hex()
    return h, salt


def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()


# tentativas de login por IP (proteção simples contra força bruta)
fails = {}
def too_many(ip):
    now = time.time()
    fails[ip] = [t for t in fails.get(ip, []) if now - t < 300]
    return len(fails[ip]) >= 8


# ---------------- servidor ----------------
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, fmt, *args):
        if '/api/' in (self.path or ''):
            super().log_message(fmt, *args)

    def end_headers(self):
        # modelos 3D e envios mudam pouco: cache de 1 dia; o resto sem cache (alterações aparecem na hora)
        p = urlparse(self.path or '').path
        if p.startswith(('/models/', '/uploads/')):
            self.send_header('Cache-Control', 'public, max-age=86400')
        else:
            self.send_header('Cache-Control', 'no-store, must-revalidate')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        if p.startswith('/admin') or p.startswith('/api/'):
            self.send_header('X-Frame-Options', 'DENY')
        super().end_headers()

    def translate_path(self, path):
        # /uploads/... vem da pasta de envios (pode ser um volume fora do código)
        clean = unquote(urlparse(path).path)
        if clean.startswith('/uploads/'):
            name = os.path.basename(clean)
            return os.path.join(UPLOAD_DIR, name) if name else UPLOAD_DIR + os.sep + '__none__'
        return super().translate_path(path)

    def client_ip(self):
        # atrás do proxy do EasyPanel o IP real é o último do X-Forwarded-For (o proxy acrescenta no fim)
        fwd = self.headers.get('X-Forwarded-For')
        return fwd.split(',')[-1].strip() if fwd else self.client_address[0]

    def is_https(self):
        return self.headers.get('X-Forwarded-Proto', '').lower() == 'https'

    # ---------- utilidades ----------
    def send_json(self, code, obj, headers=None):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def read_body(self, limit):
        n = int(self.headers.get('Content-Length') or 0)
        if n > limit:
            raise ValueError('arquivo grande demais')
        return self.rfile.read(n) if n else b''

    def read_json(self):
        try:
            return json.loads(self.read_body(MAX_JSON) or b'{}')
        except Exception:
            return None

    def cookie(self, name):
        for part in (self.headers.get('Cookie') or '').split(';'):
            k, _, v = part.strip().partition('=')
            if k == name:
                return v
        return None

    def current_user(self):
        tok = self.cookie('sid')
        if not tok:
            return None
        with db() as con:
            row = con.execute('SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id '
                              'WHERE s.token_hash = ? AND s.expires_at > ?', (sha(tok), int(time.time()))).fetchone()
        return dict(row) if row else None

    def same_origin(self):
        # pedidos que alteram dados precisam vir do próprio painel (proteção CSRF)
        return self.headers.get('X-Requested-With') == 'portfolio-admin'

    def start_session(self, user_id):
        tok = secrets.token_urlsafe(32)
        exp = int(time.time()) + SESSION_DAYS * 86400
        with db() as con:
            con.execute('DELETE FROM sessions WHERE expires_at < ?', (int(time.time()),))
            con.execute('INSERT INTO sessions VALUES (?,?,?)', (sha(tok), user_id, exp))
        secure = '; Secure' if self.is_https() else ''
        return {'Set-Cookie': f'sid={tok}; HttpOnly; SameSite=Strict; Path=/; Max-Age={SESSION_DAYS * 86400}{secure}'}

    # ---------- rotas ----------
    def do_GET(self):
        url = urlparse(self.path)
        path = unquote(url.path)
        if path.startswith('/api/'):
            return self.api_get(path, parse_qs(url.query))
        if path in ('/', '/index.html'):
            return self.send_index()
        if path in ('/admin', '/admin/'):
            self.path = '/admin/index.html'
        elif BLOCKED.search(path):
            return self.send_error(404)
        return super().do_GET()

    def do_HEAD(self):
        p = unquote(urlparse(self.path).path)
        if p in ('/', '/index.html'):
            return self.send_index()
        if BLOCKED.search(p):
            return self.send_error(404)
        return super().do_HEAD()

    def do_POST(self):
        return self.api_write('POST')

    def do_PUT(self):
        return self.api_write('PUT')

    def do_DELETE(self):
        return self.api_write('DELETE')

    def api_get(self, path, q):
        if path == '/api/health':
            return self.send_json(200, {'ok': True})
        if path == '/api/backup':
            if not self.current_user():
                return self.send_json(401, {'error': 'faça login'})
            return self.send_backup()
        if path == '/api/content':
            with db() as con:
                rows = con.execute('SELECT section, data FROM content').fetchall()
            return self.send_json(200, {r['section']: json.loads(r['data']) for r in rows})
        if path == '/api/me':
            with db() as con:
                needs_setup = con.execute('SELECT COUNT(*) FROM users').fetchone()[0] == 0
            u = self.current_user()
            return self.send_json(200, {'user': u and u['username'], 'needsSetup': needs_setup})
        if path == '/api/files':
            if not self.current_user():
                return self.send_json(401, {'error': 'faça login'})
            with db() as con:
                rows = con.execute('SELECT id, name, path, mime, size, created_at FROM files ORDER BY id DESC').fetchall()
            return self.send_json(200, [dict(r) for r in rows])
        return self.send_json(404, {'error': 'rota não encontrada'})

    def api_write(self, method):
        url = urlparse(self.path)
        path = unquote(url.path)
        if not path.startswith('/api/'):
            return self.send_error(405)
        if not self.same_origin():
            return self.send_json(403, {'error': 'pedido recusado'})
        ip = self.client_ip()

        # --- criar o primeiro administrador (só funciona com o banco vazio) ---
        if path == '/api/setup' and method == 'POST':
            data = self.read_json() or {}
            user, pw = str(data.get('username', '')).strip(), str(data.get('password', ''))
            if not re.fullmatch(r'[\w.@-]{3,40}', user) or len(pw) < 8:
                return self.send_json(400, {'error': 'Usuário (3+ letras) e senha (8+ caracteres) obrigatórios.'})
            with db_lock, db() as con:
                if con.execute('SELECT COUNT(*) FROM users').fetchone()[0]:
                    return self.send_json(409, {'error': 'O administrador já foi criado.'})
                h, salt = hash_password(pw)
                cur = con.execute('INSERT INTO users (username, pass_hash, salt, created_at) VALUES (?,?,?,?)',
                                  (user, h, salt, int(time.time())))
                uid = cur.lastrowid
            return self.send_json(200, {'ok': True, 'user': user}, self.start_session(uid))

        # --- login / logout ---
        if path == '/api/login' and method == 'POST':
            if too_many(ip):
                return self.send_json(429, {'error': 'Muitas tentativas. Espere 5 minutos.'})
            data = self.read_json() or {}
            user, pw = str(data.get('username', '')).strip(), str(data.get('password', ''))
            with db() as con:
                row = con.execute('SELECT id, pass_hash, salt FROM users WHERE username = ?', (user,)).fetchone()
            ok = row and hmac.compare_digest(hash_password(pw, row['salt'])[0], row['pass_hash'])
            if not ok:
                fails.setdefault(ip, []).append(time.time())
                return self.send_json(401, {'error': 'Usuário ou senha incorretos.'})
            fails.pop(ip, None)
            return self.send_json(200, {'ok': True, 'user': user}, self.start_session(row['id']))
        if path == '/api/logout' and method == 'POST':
            tok = self.cookie('sid')
            if tok:
                with db() as con:
                    con.execute('DELETE FROM sessions WHERE token_hash = ?', (sha(tok),))
            return self.send_json(200, {'ok': True}, {'Set-Cookie': 'sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'})

        # --- daqui para baixo, só logado ---
        me = self.current_user()
        if not me:
            return self.send_json(401, {'error': 'Faça login.'})

        if path == '/api/password' and method == 'POST':
            data = self.read_json() or {}
            cur_pw, new_pw = str(data.get('current', '')), str(data.get('new', ''))
            if len(new_pw) < 8:
                return self.send_json(400, {'error': 'A nova senha precisa de 8+ caracteres.'})
            with db() as con:
                row = con.execute('SELECT pass_hash, salt FROM users WHERE id = ?', (me['id'],)).fetchone()
                if not hmac.compare_digest(hash_password(cur_pw, row['salt'])[0], row['pass_hash']):
                    return self.send_json(401, {'error': 'Senha atual incorreta.'})
                h, salt = hash_password(new_pw)
                con.execute('UPDATE users SET pass_hash = ?, salt = ? WHERE id = ?', (h, salt, me['id']))
                # encerra as outras sessões
                tok = self.cookie('sid')
                con.execute('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?', (me['id'], sha(tok)))
            return self.send_json(200, {'ok': True})

        if path == '/api/content' and method == 'PUT':
            data = self.read_json()
            if not isinstance(data, dict):
                return self.send_json(400, {'error': 'Conteúdo inválido.'})
            bad = [k for k in data if k not in SECTIONS]
            if bad:
                return self.send_json(400, {'error': f'Seções desconhecidas: {", ".join(bad)}'})
            now = int(time.time())
            with db_lock, db() as con:
                for k, v in data.items():
                    con.execute('INSERT INTO content (section, data, updated_at) VALUES (?,?,?) '
                                'ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
                                (k, json.dumps(v, ensure_ascii=False), now))
            return self.send_json(200, {'ok': True, 'saved': sorted(data)})

        if path == '/api/upload' and method == 'POST':
            name = (parse_qs(url.query).get('name') or ['arquivo'])[0]
            base, ext = os.path.splitext(os.path.basename(name))
            ext = ext.lower()
            if ext not in UPLOAD_TYPES:
                return self.send_json(400, {'error': 'Tipo não aceito. Use JPG, PNG, WEBP, GIF ou PDF.'})
            try:
                body = self.read_body(MAX_UPLOAD)
            except ValueError:
                return self.send_json(413, {'error': f'Arquivo acima de {MAX_UPLOAD // 1048576} MB.'})
            mime, magics = UPLOAD_TYPES[ext]
            if not body or not any(body.startswith(m) for m in magics):
                return self.send_json(400, {'error': 'O conteúdo do arquivo não corresponde à extensão.'})
            safe = re.sub(r'[^\w-]+', '-', base).strip('-')[:50] or 'arquivo'
            fname = f'{int(time.time())}-{secrets.token_hex(3)}-{safe}{ext}'
            with open(os.path.join(UPLOAD_DIR, fname), 'wb') as f:
                f.write(body)
            rel = f'uploads/{fname}'
            with db() as con:
                cur = con.execute('INSERT INTO files (name, path, mime, size, created_at) VALUES (?,?,?,?,?)',
                                  (os.path.basename(name), rel, mime, len(body), int(time.time())))
            return self.send_json(200, {'ok': True, 'id': cur.lastrowid, 'url': rel, 'mime': mime})

        if path == '/api/files' and method == 'DELETE':
            fid = (parse_qs(url.query).get('id') or [''])[0]
            with db() as con:
                row = con.execute('SELECT path FROM files WHERE id = ?', (fid,)).fetchone()
                if not row:
                    return self.send_json(404, {'error': 'Arquivo não encontrado.'})
                full = os.path.join(UPLOAD_DIR, os.path.basename(row['path']))
                if os.path.exists(full):
                    os.remove(full)
                con.execute('DELETE FROM files WHERE id = ?', (fid,))
            return self.send_json(200, {'ok': True})

        if path == '/api/restore' and method == 'POST':
            try:
                data = json.loads(self.read_body(MAX_BACKUP) or b'{}')
            except ValueError:
                return self.send_json(413, {'error': 'Backup grande demais ou inválido.'})
            except Exception:
                return self.send_json(400, {'error': 'Backup inválido.'})
            if not isinstance(data, dict) or data.get('app') != 'portfolio':
                return self.send_json(400, {'error': 'Este arquivo não é um backup do portfólio.'})
            restored_files = 0
            now = int(time.time())
            with db_lock, db() as con:
                for f in data.get('files') or []:
                    name = os.path.basename(str(f.get('path', '')))
                    ext = os.path.splitext(name)[1].lower()
                    if not name or ext not in UPLOAD_TYPES:
                        continue
                    try:
                        raw = base64.b64decode(f.get('data') or '')
                    except Exception:
                        continue
                    mime, magics = UPLOAD_TYPES[ext]
                    if not any(raw.startswith(m) for m in magics):
                        continue
                    with open(os.path.join(UPLOAD_DIR, name), 'wb') as out:
                        out.write(raw)
                    rel = f'uploads/{name}'
                    if not con.execute('SELECT 1 FROM files WHERE path = ?', (rel,)).fetchone():
                        con.execute('INSERT INTO files (name, path, mime, size, created_at) VALUES (?,?,?,?,?)',
                                    (str(f.get('name') or name)[:200], rel, mime, len(raw), now))
                    restored_files += 1
                sections = [k for k in (data.get('content') or {}) if k in SECTIONS]
                for k in sections:
                    con.execute('INSERT INTO content (section, data, updated_at) VALUES (?,?,?) '
                                'ON CONFLICT(section) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
                                (k, json.dumps(data['content'][k], ensure_ascii=False), now))
            return self.send_json(200, {'ok': True, 'sections': len(sections), 'files': restored_files})

        return self.send_json(404, {'error': 'rota não encontrada'})

    # ---------- página inicial com os metadados de compartilhamento (WhatsApp, Facebook, LinkedIn, X...) ----------
    # Essas redes não rodam JavaScript: leem as tags do HTML. Por isso o servidor as preenche a cada acesso,
    # com o conteúdo do banco e o endereço completo do site (o domínio em que ele está sendo acessado).
    def base_url(self):
        proto = (self.headers.get('X-Forwarded-Proto') or 'http').split(',')[0].strip()
        host = (self.headers.get('X-Forwarded-Host') or self.headers.get('Host') or f'localhost:{PORT}').split(',')[0].strip()
        if not re.fullmatch(r'[\w.:\-\[\]]+', host):   # Host estranho: não confia
            host = f'localhost:{PORT}'
        return f'{proto}://{host}'

    def seo_block(self):
        with db() as con:
            rows = {r['section']: json.loads(r['data']) for r in con.execute(
                "SELECT section, data FROM content WHERE section IN ('profile', 'share')")}
        prof, share = rows.get('profile') or {}, rows.get('share') or {}
        name = str(prof.get('name') or 'Portfólio').strip()
        role = str(prof.get('role') or '').strip()
        title = str(share.get('title') or (f'{name} — {role}' if role else name)).strip()
        desc = str(share.get('description') or prof.get('tagline') or 'Portfólio 3D interativo: uma jornada pelo tempo.').strip()
        base = self.base_url()
        img = str(share.get('image') or 'img/share-default.jpg').strip().lstrip('/')
        if not re.fullmatch(r'(uploads|img)/[\w.\-]+', img):
            img = 'img/share-default.jpg'
        img_url = f'{base}/{img}'
        img_type = 'image/png' if img.lower().endswith('.png') else 'image/jpeg'
        e = lambda t: html.escape(t, quote=True)
        return chr(10).join([
            f'<title>{e(title)}</title>',
            f'  <meta name="description" content="{e(desc)}" />',
            f'  <link rel="canonical" href="{e(base)}/" />',
            '  <meta property="og:type" content="website" />',
            '  <meta property="og:locale" content="pt_BR" />',
            f'  <meta property="og:site_name" content="{e(name)}" />',
            f'  <meta property="og:title" content="{e(title)}" />',
            f'  <meta property="og:description" content="{e(desc)}" />',
            f'  <meta property="og:url" content="{e(base)}/" />',
            f'  <meta property="og:image" content="{e(img_url)}" />',
            f'  <meta property="og:image:secure_url" content="{e(img_url)}" />',
            f'  <meta property="og:image:type" content="{img_type}" />',
            '  <meta property="og:image:width" content="1200" />',
            '  <meta property="og:image:height" content="630" />',
            f'  <meta property="og:image:alt" content="{e(title)}" />',
            '  <meta name="twitter:card" content="summary_large_image" />',
            f'  <meta name="twitter:title" content="{e(title)}" />',
            f'  <meta name="twitter:description" content="{e(desc)}" />',
            f'  <meta name="twitter:image" content="{e(img_url)}" />',
            f'  <meta itemprop="image" content="{e(img_url)}" />',
        ])

    def send_index(self):
        with open(os.path.join(ROOT, 'index.html'), encoding='utf-8') as fh:
            page = fh.read()
        try:
            page = re.sub(r'<!--SEO-->.*?<!--/SEO-->', lambda m: self.seo_block(), page, count=1, flags=re.S)
        except Exception as ex:   # sem banco/conteúdo: fica o bloco padrão do arquivo
            print('SEO: usando metadados padrão', ex)
        body = page.encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def send_backup(self):
        # conteúdo + arquivos enviados (em base64). Não inclui usuários nem senhas.
        with db() as con:
            content = {r['section']: json.loads(r['data']) for r in con.execute('SELECT section, data FROM content')}
            rows = [dict(r) for r in con.execute('SELECT name, path, mime FROM files')]
        files = []
        for r in rows:
            full = os.path.join(UPLOAD_DIR, os.path.basename(r['path']))
            if os.path.exists(full):
                with open(full, 'rb') as fh:
                    files.append({**r, 'data': base64.b64encode(fh.read()).decode()})
        body = json.dumps({'app': 'portfolio', 'version': 1, 'created_at': int(time.time()),
                           'content': content, 'files': files}, ensure_ascii=False).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Disposition', f'attachment; filename="portfolio-backup-{time.strftime("%Y%m%d-%H%M")}.json"')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    init_db()
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('', PORT), Handler) as httpd:
        print(f'Portfólio em http://localhost:{PORT}   ·   painel em http://localhost:{PORT}/admin')
        httpd.serve_forever()
