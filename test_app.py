"""Testes de integração locais com uma base descartável."""
import os, sys, subprocess, tempfile, time, unittest, json
from pathlib import Path
from urllib.request import build_opener, HTTPCookieProcessor, Request
from urllib.error import HTTPError


def client():
    browser = build_opener(HTTPCookieProcessor())
    def post(action, **data):
        req = Request(address+action, json.dumps(data).encode(),
                      {"Content-Type":"application/json", "X-Fila":"1"})
        with browser.open(req, timeout=4) as res:
            return json.load(res)
    return post


class TestFila(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        # Use a free port for the isolated test instance.
        import socket
        with socket.socket() as s:
            s.bind(("127.0.0.1",0))
            port=s.getsockname()[1]
        global address
        address = f"http://127.0.0.1:{port}/api/"
        env = dict(os.environ, DATABASE_URL="", DB_FILE=str(Path(tmp.name)/"test.db"), DEMO="1")
        proc = subprocess.Popen([sys.executable,"-m","uvicorn","app:app","--port",str(port),
                                 "--log-level","warning"],env=env,cwd=Path(__file__).parent)
        cls.addClassCleanup(proc.wait)
        cls.addClassCleanup(proc.terminate)
        for _ in range(100):
            try:
                client()("info")
                return
            except OSError:
                if proc.poll() is not None:
                    raise
                time.sleep(.1)
        raise RuntimeError("Servidor indisponível")

    def test_roles(self):
        owner, other, tech = client(),client(),client()
        owner("demo",role="Administrador")
        other("demo",role="Solicitante")
        tech("demo",role="Técnico")
        n=owner("create",title="Tela",body="Exemplo",priority="Alta",category="TI")["id"]
        self.assertNotIn(n,[t["id"] for t in other("list")["tickets"]])
        for action in ("comment","history","advance"):
            with self.assertRaises(HTTPError) as e:
                other(action,id=n,note="x",status="Aberto")
            self.assertEqual(e.exception.code,403)
        tech("advance",id=n,status="Aberto")
        tech("comment",id=n,note="Feito")
        tech("advance",id=n,status="Em andamento")
        self.assertEqual(len(owner("history",id=n)),4)
        self.assertRaises(HTTPError,tech,"advance",id=n,status="Resolvido")
        t=next(t for t in owner("list")["tickets"] if t["id"]==n)
        self.assertEqual(t["due"]-t["created"],14400)
        self.assertEqual(t["status"],"Resolvido")

    def test_login(self):
        user,admin=client(),client()
        login=dict(email="teste@example.invalid",password="exemplo-ficticio")
        user("register",name="Teste",**login)
        self.assertEqual(user("list")["me"]["role"],"Solicitante")
        self.assertRaises(HTTPError,user,"role",email=login["email"],role="Administrador")
        user("logout")
        self.assertRaises(HTTPError,user,"list")
        user("login",**login)
        admin("demo",role="Administrador")
        admin("role",email=login["email"],role="Técnico")
        self.assertEqual(user("list")["me"]["role"],"Técnico")


if __name__=="__main__":
    unittest.main()
