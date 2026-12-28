import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Plugin, runnerImport } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));
/** Świeży moduł przy każdym wywołaniu, więc w dev widać zmiany po odświeżeniu. */
const load = async () => (await runnerImport<typeof import("./src/gry/render.tsx")>(join(root, "src/gry/render.tsx"), { root, configFile: false })).module;

/** Publiczne strony gier (`/gry/<id>`) jako gotowy HTML: przy budowaniu pliki w `dist`, w dev odpowiedź serwera Vite. */
export const gry = (): Plugin => {
  let outDir = "";
  return {
    name: "kwadrans-gry",
    configResolved(config) {
      outDir = join(config.root, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split("?")[0] ?? "";
        if (!path.startsWith("/gry/") || path.includes(".")) return next();
        try {
          const { PATHS, renderPage } = await load();
          if (!PATHS[path]) return next();
          const template = (await readFile(join(root, "index.html"), "utf8")).replace("</head>", '<link rel="stylesheet" href="/src/index.css" /></head>');
          res.setHeader("content-type", "text/html; charset=utf-8").end(renderPage(PATHS[path], template));
        } catch (error) {
          next(error);
        }
      });
    },
    async writeBundle() {
      const { PATHS, renderPage } = await load();
      const template = await readFile(join(outDir, "index.html"), "utf8");
      for (const [path, id] of Object.entries(PATHS)) {
        const file = join(outDir, `${path}.html`);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, renderPage(id, template));
      }
    },
  };
};
