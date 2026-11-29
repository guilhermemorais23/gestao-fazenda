import { createApp } from "./app.mjs";

const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT_API ?? 4000);

const server = createApp().listen(PORT, HOST, () => {
  console.log(`[api] ouvindo em http://${HOST}:${PORT}`);
});

server.on("error", (err) => {
  console.error(`[api] não consegui abrir ${HOST}:${PORT}: ${err.message}`);
  process.exit(1);
});
