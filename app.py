import hashlib, os, secrets, sqlite3, time
from contextlib import contextmanager
from pathlib import Path
from fastapi import FastAPI, Request, HTTPException, Response
from fastapi.responses import FileResponse

ROOT = Path(__file__).parent
URL = os.getenv("DATABASE_URL")
DEMO = not URL and os.getenv("DEMO", "1") == "1"
DB = os.getenv("DB_FILE") or ROOT / ("demo.db" if DEMO else "fila.db")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
sessions = {}
roles = ["Solicitante", "Técnico", "Administrador"]
sla = {"Alta": 4, "Média": 12, "Baixa": 24}
states = ["Aberto", "Em andamento", "Resolvido"]


@contextmanager
def database():
    if URL:
        import psycopg
        from psycopg.rows import dict_row
        conn = psycopg.connect(URL, row_factory=dict_row)
    else:
        conn = sqlite3.connect(DB)
        conn.row_factory = sqlite3.Row
    try:
        with conn:
            def run(sql, *args):
                return conn.execute(sql.replace("?", "%s") if URL else sql, args)
            yield run
    finally:
        conn.close()


def check(ok, msg="Acesso negado", code=403):
    if not ok:
        raise HTTPException(code, msg)


def password(value, salt):
    return hashlib.scrypt(value.encode(), salt=salt.encode(), n=16384, r=8, p=1).hex()


def init():
    key = "SERIAL PRIMARY KEY" if URL else "INTEGER PRIMARY KEY"
    with database() as q:
        q("CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,name TEXT,role TEXT,salt TEXT,pw TEXT)")
        q(f"""CREATE TABLE IF NOT EXISTS tickets(id {key},title TEXT,body TEXT,category TEXT,
        priority TEXT,status TEXT,author TEXT,agent TEXT,created BIGINT,due BIGINT,closed BIGINT)""")
        q(f"CREATE TABLE IF NOT EXISTS events(id {key},ticket INTEGER,person TEXT,note TEXT,stamp BIGINT)")
        if not DEMO or q("SELECT * FROM users LIMIT 1").fetchone():
            return
        for i, name in enumerate(["Luísa Costa", "Caio Alves", "Gustavo Henrique"]):
            q("INSERT INTO users VALUES(?,?,?,?,?)", str(i), name, roles[i], "", "")
        samples = [
            ("Sem acesso ao sistema de gestão", "Acessos", "Alta", 0, 1),
            ("Impressora da recepção offline", "Equipamentos", "Média", 1, 3),
            ("Wi-Fi instável na sala de reuniões", "Rede", "Alta", 1, 5),
            ("Instalação de leitor de PDF", "Software", "Baixa", 0, 7),
            ("Atualizar permissões da equipe", "Acessos", "Média", 0, 9),
            ("Monitor extra sem sinal", "Equipamentos", "Alta", 2, 20),
            ("Falha ao abrir planilha", "Software", "Média", 2, 28),
            ("Cabo de rede danificado", "Rede", "Baixa", 1, 34),
            ("Configurar segundo monitor", "Equipamentos", "Baixa", 2, 50),
            ("Atualização do navegador", "Software", "Baixa", 2, 80)]
        for title, cat, pr, st, hours in reversed(samples):
            t = int(time.time()) - hours*3600
            num = q("INSERT INTO tickets(title,body,category,priority,status,author,agent,created,due,closed) VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id",
                    title, "Exemplo fictício para testar a fila de suporte.", cat, pr, states[st], "0",
                    "1" if st else "", t, t+sla[pr]*3600, t+3600 if st==2 else None).fetchone()["id"]
            for j in range(st+1):
                q("INSERT INTO events(ticket,person,note,stamp) VALUES(?,?,?,?)", num,
                  "Caio Alves" if j else "Luísa Costa", states[j], t+j*1800)


init()


@app.get("/")
def home():
    return FileResponse(ROOT / "index.html")


@app.get("/assets/{name}")
def asset(name: str):
    check(name in {"ui.js","style.css","react.js","react-dom.js","htm.js"})
    return FileResponse(ROOT / name, media_type="text/css" if name.endswith("css") else "application/javascript")


@app.post("/api/{action}")
def api(action: str, data: dict, request: Request, response: Response):
    check(request.headers.get("x-fila") == "1")
    response.headers["Cache-Control"] = "no-store"
    now = int(time.time())
    token = request.cookies.get("session", "")
    email, until = sessions.get(token, ("", 0))
    def field(k, limit=100):
        s = data.get(k)
        check(isinstance(s,str) and 0<len(s.strip())<=limit, "Confira o campo "+k, 400)
        return s.strip()
    with database() as q:
        if action=="info":
            return {"demo":DEMO}
        if action=="logout":
            sessions.pop(token,None)
            response.delete_cookie("session")
            return {}
        if action in ("login","register","demo"):
            if action=="demo":
                check(DEMO and data.get("role") in roles)
                email=str(roles.index(data["role"]))
            else:
                email=field("email",200).lower()
                pwd=field("password",256)
                check("@" in email and len(pwd)>=8,"Use e-mail e senha com pelo menos 8 caracteres",400)
                if action=="register":
                    salt=secrets.token_hex(16)
                    role=roles[2] if not DEMO and email==os.getenv("ADMIN_EMAIL") else roles[0]
                    result=q("INSERT INTO users VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING",
                             email,field("name",60),role,salt,password(pwd,salt))
                    check(result.rowcount,"Conta já cadastrada",409)
                else:
                    row=q("SELECT * FROM users WHERE email=?",email).fetchone()
                    check(row and secrets.compare_digest(row["pw"],password(pwd,row["salt"])),"E-mail ou senha inválidos",401)
            token=secrets.token_urlsafe(32)
            sessions[token]=(email,now+28800)
            response.set_cookie("session",token,httponly=True,samesite="strict",max_age=28800)
            return {}
        check(until>now,"Entre para continuar",401)
        me=dict(q("SELECT email,name,role FROM users WHERE email=?",email).fetchone())
        staff=me["role"]!=roles[0]
        admin=me["role"]==roles[2]
        if action=="list":
            users=[dict(x) for x in q("SELECT email,name,role FROM users ORDER BY name")] if staff else [me]
            tickets=[dict(x) for x in q("SELECT * FROM tickets WHERE author=? OR ?=1 ORDER BY created DESC,id DESC",email,int(staff))]
            return dict(me=me,users=users,tickets=tickets)
        if action=="role":
            check(admin and data.get("role") in roles and data.get("email")!=email and "@" in field("email",200))
            q("UPDATE users SET role=? WHERE email=?",data["role"],data["email"])
            return {}
        if action=="create":
            pr=field("priority")
            check(pr in sla,"Prioridade inválida",400)
            num=q("INSERT INTO tickets(title,body,category,priority,status,author,agent,created,due) VALUES(?,?,?,?,?,?,?,?,?) RETURNING id",
                  field("title"),field("body",2000),field("category",40),pr,states[0],email,"",now,now+sla[pr]*3600).fetchone()["id"]
            note="Chamado aberto"
        else:
            num=data.get("id")
            check(type(num) is int)
            row=q("SELECT * FROM tickets WHERE id=?",num).fetchone()
            check(row and (staff or row["author"]==email))
            if action=="history":
                return [dict(x) for x in q("SELECT * FROM events WHERE ticket=? ORDER BY id",num)]
            if action=="comment":
                note=field("note",1000)
            elif action=="advance":
                check(staff and row["status"]!=states[-1] and row["status"]==data.get("status"))
                status=states[states.index(row["status"])+1]
                result=q("UPDATE tickets SET status=?,agent=?,closed=? WHERE id=? AND status=?",
                         status,row["agent"] or email,now if status==states[-1] else None,num,row["status"])
                check(result.rowcount,"Atualize a fila",409)
                note="Status alterado para "+status
            else:
                raise HTTPException(404)
        q("INSERT INTO events(ticket,person,note,stamp) VALUES(?,?,?,?)",num,me["name"],note,now)
        return {"id":num}


if __name__=="__main__":
    import uvicorn
    uvicorn.run(app,host="127.0.0.1",port=8765)
