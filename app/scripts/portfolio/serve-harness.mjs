import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
const files = new Map([['/', ['harness.html','text/html; charset=utf-8']], ['/parent.mjs', ['parent.mjs','text/javascript; charset=utf-8']], ['/capture', ['capture-host.html','text/html; charset=utf-8']], ['/capture.mjs', ['capture.mjs','text/javascript; charset=utf-8']]])
createServer(async (req,res) => {
  const file = files.get(new URL(req.url, 'http://localhost').pathname)
  if (!file) { res.writeHead(404); res.end(); return }
  res.setHeader('Cache-Control','no-store'); res.setHeader('Content-Type',file[1])
  res.end(await readFile(new URL(file[0], import.meta.url)))
}).listen(4198, '127.0.0.1', () => console.log('Harness: http://localhost:4198 (child: http://localhost:5174/portfolio.html)'))
