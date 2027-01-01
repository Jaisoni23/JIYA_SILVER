const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function setupProxy(app) {
  app.use(
    "/api",
    createProxyMiddleware({
      target: process.env.API_PROXY_TARGET || "http://backend:8000",
      changeOrigin: true,
    })
  );
  app.use(
    "/media",
    createProxyMiddleware({
      target: process.env.API_PROXY_TARGET || "http://backend:8000",
      changeOrigin: true,
    })
  );
};
