import type { Block, TOCEntry } from "@/types/article";
import xss, { safeAttrValue } from "xss";

export type { Block, TOCEntry };

export const generateSlug = (text: string): string => {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
};

export const generateBlockId = (): string => {
  return `block_${crypto.randomUUID()}`;
};

const SAFE_URL_PROTOCOLS = new Set(["http:", "https:"]);

export function isSafeHttpOrRelativeUrl(
  raw: string,
  allowHash: boolean = false,
): boolean {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return !trimmed.startsWith("//");
  if (allowHash && trimmed.startsWith("#")) return true;
  try {
    const parsed = new URL(trimmed);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const XSS_OPTIONS = {
  whiteList: {
    p: [],
    br: [],
    strong: [],
    em: [],
    u: [],
    s: [],
    a: ["href", "target", "rel"],
    img: ["src", "alt", "class", "data-asset-id", "width", "height"],
    video: ["src", "class", "data-asset-id", "controls", "width", "height"],
    h1: ["id"],
    h2: ["id"],
    h3: ["id"],
    h4: ["id"],
    h5: ["id"],
    h6: ["id"],
    ul: [],
    ol: [],
    li: [],
    blockquote: [],
    pre: [],
    code: ["class"],
    span: ["class"],
    div: ["class"],
    figure: [],
    figcaption: [],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style"],
  safeAttrValue(
    tag: string,
    name: string,
    value: string,
    cssFilter: Parameters<typeof safeAttrValue>[3],
  ) {
    if (tag === "a" && name === "href") {
      return isSafeHttpOrRelativeUrl(value, true)
        ? safeAttrValue(tag, name, value, cssFilter)
        : "";
    }
    if ((tag === "img" || tag === "video") && name === "src") {
      return isSafeHttpOrRelativeUrl(value, false)
        ? safeAttrValue(tag, name, value, cssFilter)
        : "";
    }
    if (tag === "a" && name === "target") {
      return value === "_blank" ? "_blank" : "";
    }
    return safeAttrValue(tag, name, value, cssFilter);
  },
  onTagAttr(tag: string, name: string, value: string, isWhiteAttr: boolean) {
    if (tag === "a" && name === "target" && value === "_blank" && isWhiteAttr) {
      return 'target="_blank" rel="noopener noreferrer"';
    }
    return undefined;
  },
};

export const sanitizeHtml = (html: string): string => {
  return xss(html, XSS_OPTIONS);
};

export const parseHtmlToBlocks = (html: string): Block[] => {
  const blocks: Block[] = [];
  if (!html || !html.trim()) return blocks;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const root = doc.body;

  const processNode = (node: Node): Block | null => {
    if (node.nodeType !== Node.ELEMENT_NODE) return null;

    const element = node as Element;
    const tagName = element.tagName.toLowerCase();

    switch (tagName) {
      case "h1":
      case "h2":
      case "h3":
      case "h4":
      case "h5":
      case "h6": {
        const level = parseInt(tagName.replace("h", ""));
        const title = element.textContent?.trim() || "";
        return {
          id: generateBlockId(),
          type: "heading",
          content: title,
          level,
        };
      }
      case "img": {
        const src = element.getAttribute("src") || "";
        const alt = element.getAttribute("alt") || "";
        const assetId = element.getAttribute("data-asset-id") || undefined;
        // Store both URL (for immediate display) and assetId (for reference)
        return {
          id: generateBlockId(),
          type: "image",
          content: alt,
          url: src,
          assetId,
        };
      }
      case "video": {
        const src = element.getAttribute("src") || "";
        const assetId = element.getAttribute("data-asset-id") || undefined;
        // Store both URL (for immediate display) and assetId (for reference)
        return {
          id: generateBlockId(),
          type: "video",
          content: "",
          url: src,
          assetId,
        };
      }
      case "a": {
        const href = element.getAttribute("href") || "";
        const linkText = element.textContent?.trim() || "";
        return {
          id: generateBlockId(),
          type: "link",
          content: linkText,
          href,
        };
      }
      case "pre": {
        const code = element.querySelector("code");
        const codeText = code?.textContent || element.textContent || "";
        const lang = code?.getAttribute("class")?.replace("language-", "") || "";
        return {
          id: generateBlockId(),
          type: "code",
          content: codeText,
          language: lang,
        };
      }
      case "blockquote": {
        const quoteText = element.textContent?.trim() || "";
        return {
          id: generateBlockId(),
          type: "quote",
          content: quoteText,
        };
      }
      case "ul":
      case "ol": {
        const items = Array.from(element.querySelectorAll("li")).map(
          (li) => li.textContent?.trim() || ""
        );
        return {
          id: generateBlockId(),
          type: "list",
          content: JSON.stringify({ ordered: tagName === "ol", items }),
        };
      }
      case "p": {
        const text = element.textContent?.trim() || "";
        if (!text) return null;
        return {
          id: generateBlockId(),
          type: "paragraph",
          content: text,
        };
      }
      default: {
        if (element.textContent?.trim()) {
          return {
            id: generateBlockId(),
            type: "paragraph",
            content: element.textContent.trim(),
          };
        }
        return null;
      }
    }
  };

  const traverse = (node: Node) => {
    for (let i = 0; i < node.childNodes.length; i++) {
      const child = node.childNodes[i];
      if (child.nodeType === Node.ELEMENT_NODE) {
        const element = child as Element;
        const tagName = element.tagName.toLowerCase();

        if (["div", "section", "article"].includes(tagName)) {
          traverse(child);
        } else {
          const block = processNode(child);
          if (block) blocks.push(block);
        }
      }
    }
  };

  traverse(root);
  return blocks;
};

export const extractTOC = (blocks: Block[]): TOCEntry[] => {
  return blocks
    .filter((block) => block.type === "heading")
    .map((block) => ({
      slug: generateSlug(block.content),
      level: block.level || 2,
      title: block.content,
    }));
};

export const generateHeadingSlug = (text: string): string => {
  return generateSlug(text);
};

export const blocksToHtml = (blocks: Block[], assetUrlMap?: Record<string, string>): string => {
  const raw = blocks
    .map((block) => {
      switch (block.type) {
        case "heading": {
          const level = Math.min(6, Math.max(1, Number(block.level) || 2));
          return `<h${level}>${block.content}</h${level}>`;
        }
        case "image": {
          const imageUrl = block.url || (block.assetId && assetUrlMap ? assetUrlMap[block.assetId] : "");
          const safeSrc = isSafeHttpOrRelativeUrl(imageUrl, false) ? escapeAttr(imageUrl) : "";
          const safeAlt = escapeAttr(block.content || "");
          const imgAttrs = block.assetId ? ` data-asset-id="${escapeAttr(block.assetId)}"` : "";
          return safeSrc ? `<img src="${safeSrc}" alt="${safeAlt}"${imgAttrs} />` : "";
        }
        case "code":
          return `<pre><code class="language-${escapeAttr(block.language || "")}">${block.content}</code></pre>`;
        case "quote":
          return `<blockquote>${block.content}</blockquote>`;
        case "list": {
          try {
            const { ordered, items } = JSON.parse(block.content);
            const tag = ordered ? "ol" : "ul";
            const listItems = (items as string[]).map((item: string) => `<li>${item}</li>`).join("");
            return `<${tag}>${listItems}</${tag}>`;
          } catch {
            return "";
          }
        }
        case "link": {
          const safeHref = isSafeHttpOrRelativeUrl(block.href || "", true)
            ? escapeAttr(block.href || "")
            : "#";
          return `<a href="${safeHref}" class="text-[#3182ce] underline hover:text-[#2c5282]">${block.content}</a>`;
        }
        case "video": {
          const videoUrl = block.url || (block.assetId && assetUrlMap ? assetUrlMap[block.assetId] : "");
          const safeSrc = isSafeHttpOrRelativeUrl(videoUrl, false) ? escapeAttr(videoUrl) : "";
          const vidAttrs = block.assetId ? ` data-asset-id="${escapeAttr(block.assetId)}"` : "";
          return safeSrc
            ? `<video controls class="rounded-md max-w-full h-auto" src="${safeSrc}"${vidAttrs}></video>`
            : "";
        }
        case "paragraph":
        default:
          return `<p>${block.content}</p>`;
      }
    })
    .join("\n");
  return sanitizeHtml(raw);
};

export const htmlToBlocks = (html: string): { blocks: Block[]; toc: TOCEntry[] } => {
  const blocks = parseHtmlToBlocks(html);
  const toc = extractTOC(blocks);
  return { blocks, toc };
};

export const isLegacyContent = (content: string): boolean => {
  return content.includes("<p>") || content.includes("<h") || content.includes("<img");
};

export const convertLegacyContent = (content: string): { blocks: Block[]; toc: TOCEntry[] } => {
  return htmlToBlocks(sanitizeHtml(content));
};
