import * as cheerio from "cheerio";

export interface FetchResult {
  success: boolean;
  content?: string;
  error?: string;
  url?: string;
  title?: string;
}

/**
 * Fetch and extract text content from a privacy policy URL
 */
export async function fetchPolicyContent(url: string): Promise<FetchResult> {
  try {
    // Validate URL
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return {
          success: false,
          error: "Invalid URL protocol. Only HTTP and HTTPS are supported.",
        };
      }
    } catch {
      return {
        success: false,
        error: "Invalid URL format.",
      };
    }

    // Fetch the page with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

    let response: Response;
    try {
      response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; AIPrivacyProtector/1.0)",
          Accept:
            "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
        redirect: "follow",
      });
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (error.name === "AbortError") {
        return {
          success: false,
          error: "Request timeout. The URL took too long to respond.",
        };
      }
      return {
        success: false,
        error: `Failed to fetch URL: ${error.message}`,
      };
    } finally {
      clearTimeout(timeoutId);
    }

    // Check response status
    if (!response.ok) {
      if (response.status === 404) {
        return {
          success: false,
          error: "Page not found (404). Please check the URL.",
        };
      }
      return {
        success: false,
        error: `HTTP error ${response.status}: ${response.statusText}`,
      };
    }

    // Get content type
    const contentType = response.headers.get("content-type");
    if (!contentType || !contentType.includes("html")) {
      return {
        success: false,
        error:
          "URL does not return HTML content. Please provide a web page URL.",
      };
    }

    // Parse HTML
    const html = await response.text();
    const $ = cheerio.load(html);
    const title = $("title").text().trim() || $("h1").first().text().trim();
    const content = extractTextContent(html);

    if (!content || content.trim().length < 100) {
      return {
        success: false,
        error: "Could not extract sufficient text content from the page.",
      };
    }

    return {
      success: true,
      content: content.trim(),
      url: response.url, // Final URL after redirects
      title: title || undefined,
    };
  } catch (error) {
    console.error("Error fetching policy content:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "An unexpected error occurred",
    };
  }
}

/**
 * Extract clean text content from HTML
 */
function extractTextContent(html: string): string {
  const $ = cheerio.load(html);

  // Remove unwanted elements
  $(
    'script, style, noscript, iframe, nav, header, footer, aside, [role="navigation"], [role="banner"], [role="complementary"]',
  ).remove();

  // Try to find main content containers (common patterns for privacy policies)
  const mainSelectors = [
    "main",
    '[role="main"]',
    "article",
    ".content",
    ".main-content",
    "#content",
    "#main",
    ".policy-content",
    ".privacy-policy",
    ".terms-content",
  ];

  let content = "";
  for (const selector of mainSelectors) {
    const element = $(selector);
    if (element.length > 0) {
      content = element.text();
      if (content.length > 500) {
        break;
      }
    }
  }

  // Fallback to body if no main content found
  if (!content || content.length < 500) {
    content = $("body").text();
  }

  // Clean up whitespace
  content = content
    .replace(/\s+/g, " ") // Replace multiple spaces with single space
    .replace(/\n\s*\n/g, "\n") // Remove empty lines
    .trim();

  return content;
}

/**
 * Validate if a string is a valid URL
 */
export function isValidUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}
