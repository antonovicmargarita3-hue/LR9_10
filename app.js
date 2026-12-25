const http = require('http');
const url = require('url');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = status < 500;
  }
}

class App {
  constructor() {
    this.routes = {
      GET: [], POST: [], PUT: [], PATCH: [], DELETE: []
    };
    this.middlewares = [];
    this.errorHandlers = [];
  }

  use(fn) {
    if (fn.length === 4) this.errorHandlers.push(fn);
    else this.middlewares.push(fn);
  }

  // ---- Задание 7: единая регистрация ----
  #register(method, path, handler) {
    if (typeof path !== 'string' || typeof handler !== 'function') {
      throw new TypeError(`Неверная сигнатура маршрута ${method} ${path}`);
    }
    this.routes[method].push({ path, handler });
  }

  get(path, handler)    { this.#register('GET', path, handler); }
  post(path, handler)   { this.#register('POST', path, handler); }
  put(path, handler)    { this.#register('PUT', path, handler); }
  patch(path, handler)  { this.#register('PATCH', path, handler); }
  delete(path, handler) { this.#register('DELETE', path, handler); }

  #matchRoute(method, pathname) {
    const routes = this.routes[method] || [];

    for (const route of routes) {
      const routeParts = route.path.split('/').filter(Boolean);
      const pathParts = pathname.split('/').filter(Boolean);

      if (routeParts.length !== pathParts.length) continue;

      const params = {};
      let matched = true;

      for (let i = 0; i < routeParts.length; i++) {
        if (routeParts[i].startsWith(':')) {
          params[routeParts[i].slice(1)] = pathParts[i];
        } else if (routeParts[i] !== pathParts[i]) {
          matched = false;
          break;
        }
      }

      if (matched) return { handler: route.handler, params };
    }

    return null;
  }

  #parseBody(req) {
    return new Promise((resolve, reject) => {
      let data = '';
      req.on('data', chunk => { data += chunk; });
      req.on('end', () => {
        if (!data) return resolve({});
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new HttpError(400, 'Некорректный JSON в теле запроса')); }
      });
      req.on('error', () => reject(new HttpError(400, 'Ошибка чтения тела запроса')));
    });
  }

  async #runMiddlewares(req, res) {
    for (const mw of this.middlewares) {
      await mw(req, res);
      if (res.writableEnded) return;
    }
  }

  #runErrorHandlers(err, req, res) {
    if (res.headersSent) return;

    const status = err.status || 500;
    const message = err.expose ? err.message : 'Внутренняя ошибка сервера';

    if (this.errorHandlers.length === 0) {
      res.statusCode = status;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: message }));
      return;
    }

    let i = 0;
    const next = (e) => {
      const fn = this.errorHandlers[i++];
      if (!fn) {
        if (!res.headersSent) {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: message }));
        }
        return;
      }
      try { fn(e || err, req, res, next); }
      catch (e2) { console.error('[errorHandler crash]', e2); }
    };
    next(err);
  }

  // ---- Задание 6: listen(PORT, handler) ----
  listen(port, callback) {
    const server = http.createServer(async (req, res) => {
      try {
        const parsedUrl = url.parse(req.url, true);
        const method = req.method.toUpperCase();
        const pathname = parsedUrl.pathname;

        req.query = parsedUrl.query;
        req.params = {};
        req.body = {};

        res.statusCode = 200;
        res.status = (code) => { res.statusCode = code; return res; };
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data, null, 2));
        };
        res.send = (data) => {
          if (typeof data === 'object') res.json(data);
          else {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(String(data));
          }
        };

        if (['POST', 'PUT', 'PATCH'].includes(method)) {
          req.body = await this.#parseBody(req);
        }

        await this.#runMiddlewares(req, res);
        if (res.writableEnded) return;

        const matched = this.#matchRoute(method, pathname);
        if (!matched) {
          return res.status(404).json({ error: 'Маршрут не найден' });
        }

        req.params = matched.params;
        await matched.handler(req, res);

      } catch (err) {
        console.error(err);
        this.#runErrorHandlers(err, req, res);
      }
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`Порт ${port} уже занят`);
      } else {
        console.error('Ошибка сервера:', err);
      }
      process.exit(1);
    });

    server.listen(port, () => {
      if (typeof callback === 'function') callback(server);
    });

    return server;
  }
}

module.exports = App;
module.exports.HttpError = HttpError;


