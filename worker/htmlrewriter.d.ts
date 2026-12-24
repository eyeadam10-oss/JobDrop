// The part of Cloudflare's HTMLRewriter that worker/seo.ts uses. (The full Workers types
// clash with the DOM types this folder is checked against, so only this is declared.)

interface RewriterElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): RewriterElement;
  setInnerContent(content: string, options?: { html?: boolean }): RewriterElement;
  append(content: string, options?: { html?: boolean }): RewriterElement;
  remove(): RewriterElement;
}

declare class HTMLRewriter {
  on(selector: string, handlers: { element?: (element: RewriterElement) => void }): HTMLRewriter;
  transform(response: Response): Response;
}
