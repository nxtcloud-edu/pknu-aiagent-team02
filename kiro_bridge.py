"""게임과 Kiro CLI를 잇는 로컬 중계 서버 (추가 설치할 파이썬 패키지 없음)

준비: Kiro CLI를 설치하고 `kiro-cli login`으로 로그인하거나 KIRO_API_KEY 환경 변수를 설정한다.
실행: python kiro_bridge.py   ->  http://localhost:8130 을 연다.

Kiro에는 브라우저가 직접 부를 공개 API가 없어 CLI의 비대화형 모드를 쓴다.
- 이 컴퓨터(127.0.0.1)에서만 접속되고, 이 서버가 연 페이지의 요청만 받는다.
- Kiro 에이전트에는 도구를 하나도 주지 않아 파일을 읽거나 명령을 실행할 수 없다.
- 인증 정보는 Kiro CLI가 직접 읽으며 브라우저로 전달되지 않는다.
"""
import json, os, re, shutil, signal, subprocess, sys, tempfile, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get('PORT', 8130))
ROOT = os.path.dirname(os.path.abspath(__file__))
HOSTS = {f'localhost:{PORT}', f'127.0.0.1:{PORT}'}
PUBLIC = re.compile(r'/(index\.html|game\.html|assets/[\w-]+\.(png|webp))?')
TIMEOUT, MAX_BODY = 60, 64 * 1024
AGENT = {'name': 'boss-tactics', 'description': '보스 전술을 JSON으로만 답하는 에이전트',
         'prompt': '너는 게임의 보스 전술 에이전트다. 설명이나 코드 블록 없이 JSON 객체 하나로만 답하라.',
         'tools': [], 'allowedTools': [], 'mcpServers': {}, 'includeMcpJson': False, 'resources': [], 'hooks': {}}
busy = threading.Lock()


class BridgeError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def stop(proc):
    if os.name == 'nt':
        subprocess.run(['taskkill', '/T', '/F', '/PID', str(proc.pid)], capture_output=True)
    else:
        os.killpg(proc.pid, signal.SIGKILL)


def ask_kiro(prompt, model):
    exe = shutil.which('kiro-cli')
    if not exe:
        raise BridgeError(503, 'Kiro CLI가 설치되어 있지 않음')
    # 빈 임시 폴더에서 실행해 프로젝트 파일이 문맥에 섞이지 않게 한다
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as cwd:
        os.makedirs(os.path.join(cwd, '.kiro', 'agents'))
        with open(os.path.join(cwd, '.kiro', 'agents', 'boss-tactics.json'), 'w', encoding='utf-8') as f:
            json.dump(AGENT, f, ensure_ascii=False)
        proc = subprocess.Popen(
            [exe, 'chat', '--no-interactive', '--agent', 'boss-tactics', '--trust-tools=', '--model', model, '--wrap', 'never'],
            cwd=cwd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding='utf-8', errors='replace', start_new_session=os.name != 'nt')
        try:
            out, err = proc.communicate(prompt, timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            stop(proc)
            proc.communicate()
            raise BridgeError(504, 'Kiro 응답 시간 초과')
    if proc.returncode:
        print(err.strip()[-800:], file=sys.stderr)   # 자세한 원인은 이 창에만 남긴다
        raise BridgeError(502, 'Kiro 실행 실패. 로그인 상태와 모델 이름을 확인')
    return re.sub(r'\x1b\[[0-9;?]*[A-Za-z]', '', out).strip()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=ROOT)

    def reply(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_head(self):   # GET과 HEAD: 게임에 필요한 파일만 내보낸다
        if self.headers.get('Host') not in HOSTS or not PUBLIC.fullmatch(self.path.split('?')[0]):
            self.send_error(404)
            return None
        return super().send_head()

    def do_POST(self):
        try:
            if self.path != '/kiro':
                raise BridgeError(404, '없는 주소')
            host = self.headers.get('Host')
            if host not in HOSTS or self.headers.get('Origin') != f'http://{host}':
                raise BridgeError(403, '허용되지 않은 출처')
            try:
                size = int(self.headers.get('Content-Length', ''))
                if not 0 < size <= MAX_BODY:
                    raise ValueError
                data = json.loads(self.rfile.read(size))
                prompt, model = data['prompt'], data['model']
                if not isinstance(prompt, str) or not re.fullmatch(r'\w[\w.-]{0,60}', model):
                    raise ValueError
            except (ValueError, KeyError, TypeError):
                raise BridgeError(400, '요청 형식 오류')
            if not busy.acquire(blocking=False):
                raise BridgeError(429, '이전 분석이 아직 진행 중')
            try:
                text = ask_kiro(prompt, model)
            finally:
                busy.release()
            self.reply(200, {'text': text})
        except BridgeError as e:
            self.reply(e.status, {'error': str(e)})


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print(f'게임 주소: http://localhost:{PORT}   (끝내려면 Ctrl+C)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
