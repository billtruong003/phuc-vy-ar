import http.server,os,functools
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,'.mjs':'text/javascript','.js':'text/javascript','.wasm':'application/wasm','.webp':'image/webp','.glb':'model/gltf-binary'}
    def translate_path(s,p):
        p=p.split('?')[0]
        if p.startswith('/nm/'): return 'node_modules/'+p[4:]
        return './'+p.lstrip('/')
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8123),H).serve_forever()
