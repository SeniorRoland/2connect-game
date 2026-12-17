import { readFileSync as read, mkdirSync, writeFileSync } from "node:fs";
import { Script } from "node:vm";
const load = (path) => read(path, "utf8");
export function bundle() {
  const shell = load("src/index.html");
  const html = shell
    .replace(
      /<link [^>]*href="style.css"[^>]*>/,
      () => "<style>" + load("src/style.css") + "</style>",
    )
    .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
      const code =
        name === "three.min.js"
          ? "/*" +
            load("node_modules/three/LICENSE") +
            "*/\n" +
            load("node_modules/three/build/" + name)
          : load("src/" + name);
      new Script(code, { filename: name });
      return (
        "<script>\n" + code.replaceAll("</script", "<\\/script") + "\n</script>"
      );
    });
  return html;
}
export function build() {
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/index.html", bundle());
}
if (process.argv[1]?.endsWith("build.mjs")) build();
