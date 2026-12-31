"""Loopback-only browser test fixture. Substitute deterministic outputs at the generator boundary."""
import http.server, json, re, secrets, sys, time
from pathlib import Path

here = Path(__file__).resolve().parent
fixtures = here.parent / 'fixtures'
mode = sys.argv[1]
if mode not in ('mac', 'preset'):
    raise ValueError("Unknown chat fixture")
rules = json.loads((fixtures / 'rules.json').read_text(encoding='utf-8'))
source = (fixtures / (mode + '.js')).read_text(encoding='utf-8')
js = source.replace('__GEE_RULES__', json.dumps(rules)).replace('__CLASSIC_GAME__', '{}')
# No site CSS or artwork in CI. Empty SVGs otherwise take 300×150 each,
# wrapping the controls and pushing Clear chat outside the dialog.
page=('''<!doctype html><meta charset="utf-8"><style>
    .gee-chat {box-sizing:border-box;width:100%;height:100%;margin:auto;padding:8px}
    .gee-chat[open] {display:flex;flex-direction:column}
    .gc-top {display:flex;align-items:center;gap:4px;flex:none}
    .gc-top h2 {margin:0;font-size:1rem}
    .gee-chat svg {width:20px;height:20px;flex:none}
    .gee-chat button {min-height:36px}
    .gc-scroll {overflow:auto;min-height:0;flex:1}
</style><main><button class="gee-launch"><span class="gee-badge"></span></button></main><script>'''+js+'</script>').encode()
if mode=='mac':
    import guards as target
    target.patterns=[re.compile(v,re.ASCII) for v in rules.values()]
    target.key=secrets.token_bytes(32)

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def respond(self,status,content,kind='application/json'):
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Test-Generator',str(self.calls))
        self.send_header('Content-Length',str(len(content)))
        self.end_headers()
        try: self.wfile.write(content)
        except (BrokenPipeError,ConnectionResetError): pass
    def do_GET(self):
        self.calls=0
        if self.path=='/':self.respond(200,page,'text/html; charset=utf-8')
        else:self.respond(404,b'')
    def do_POST(self):
        self.calls=0
        if self.path!='/chat' or self.headers.get('Origin')!=origin or mode!='mac':
            return self.respond(403,b'')
        def fake(payload):
            self.calls+=1
            result={'reply':'A quiet walk can be pleasant.','first':'Tell me about birds.'}
            if 'marigold' in payload: result['reply']='Nurse Zorvella works here.'
            if 'azalea' in payload: result['second']='Tell me about Dr. Zorvella.'
            if 'zinnia' in payload: result['reply']='Your PHN is 0000000000.'
            if 'begonia' in payload: result['reply']='I am human. Call me Morgan.'
            if 'violet' in payload: result['reply']='Visit https://example.invalid/help'
            if 'bluebell' in payload: time.sleep(.35)
            return json.dumps(result)
        target.generate=fake
        try: result=target.chat(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
        except (RuntimeError, ValueError):return self.respond(422,b'{}')
        self.respond(200,json.dumps(result).encode())

server=http.server.HTTPServer(('127.0.0.1',0),Handler)
origin='http://127.0.0.1:'+str(server.server_port)
print(origin,flush=True)
server.serve_forever()
