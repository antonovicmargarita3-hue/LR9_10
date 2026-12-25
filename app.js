const http = require('http');
const url = require('url');

class App {
  constructor() {
    this.routes = {
      GET: [],
      POST: [],
      PUT: [],
      PATCH: [],
      DELETE: []
    };
    this.middlewares = [];
  }

  use(fn) {
    this.middlewares.push(fn);
  }

  get(path, handler) {
    this.routes.GET.push({ path, handler });
  }

  post(path, handler) {
    this.routes.POST.push({ path, handler });
  }

  put(path, handler) {
    this.routes.PUT.push({ path, handler });
  }

  patch(path, handler) {
    this.routes.PATCH.push({ path, handler });
  }

  delete(path, handler) {
    this.routes.DELETE.push({ path, handler });
  }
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
          const paramName = routeParts[i].slice(1);
          params[paramName] = pathParts[i];
        } else if (routeParts[i] !== pathParts[i]) {
          matched = false;
          break;
        }
      }

      if (matched) {
        return { handler: route.handler, params };
      }
    }

    return null;
  }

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

        res.status = (code) => {
          res.statusCode = code;
          return res;
        };

        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data, null, 2));
        };

        res.send = (data) => {
          if (typeof data === 'object') {
            res.json(data);
          } else {
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(String(data));
          }
        };
        const matched = this.#matchRoute(method, pathname);

        if (!matched) {
          return res.status(404).json({ error: 'Маршрут не найден' });
        }

        req.params = matched.params;
        await matched.handler(req, res);

      } catch (err) {
        console.error(err);
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Внутренняя ошибка сервера' }));
      }
    });

    server.listen(port, callback);
  }
}

module.exports = App;