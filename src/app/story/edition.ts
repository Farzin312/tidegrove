import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

// Host the exact offline edition. No account or authoring service is accessible here.
const root = path.join(process.cwd(), "docs");
const asset = /^(?:[a-z0-9-]+\.html|reader\.(?:js|css)|search\.js|tokens\.css)$/;
export const pages = async () => (await readdir(path.join(root, "story"))).filter(name => asset.test(name));

export async function edition(file?: string) {
  if (file !== undefined && !asset.test(file)) return new Response(null, { status: 404 });
  const source = file === "tokens.css" ? path.join(process.cwd(), "src/styles/tokens.css") : file ? path.join(root, "story", file) : path.join(root, "story.html");
  const content = await readFile(source, "utf8");
  const type = file?.endsWith(".js") ? "text/javascript" : file?.endsWith(".css") ? "text/css" : "text/html";
  const body = type === "text/html"
    ? content.replaceAll('src="../../public/art/', 'src="/art/').replaceAll('src="../public/art/', 'src="/art/')
      .replaceAll('href="../story.html', 'href="/story')
    : content;
  return new Response(body, { headers: {
    "Content-Type": type + "; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  } });
}
