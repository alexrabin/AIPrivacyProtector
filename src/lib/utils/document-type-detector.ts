/**
 * Detects the document type based on URL patterns
 */

export type DocumentType =
  | "PRIVACY_POLICY"
  | "TERMS_AND_CONDITIONS"
  | "UNKNOWN";

interface DetectionResult {
  type: DocumentType;
  confidence: "high" | "medium" | "low";
}

/**
 * Detects document type from URL by analyzing path segments and patterns
 * @param url The URL to analyze
 * @returns The detected document type with confidence score
 */
export function detectDocumentType(url: string): DetectionResult {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname.toLowerCase();
    const fullUrl = url.toLowerCase();

    // High confidence patterns for Privacy Policy
    const privacyHighConfidence = [
      /\/privacy[-_]?policy/,
      /\/privacy$/,
      /\/privacy\//,
      /privacy[-_]?policy\.html?$/,
      /\/pp$/,
      /\/privacy-notice/,
    ];

    // Medium confidence patterns for Privacy Policy
    const privacyMediumConfidence = [
      /privacy/,
      /data[-_]?protection/,
      /cookie[-_]?policy/,
    ];

    // High confidence patterns for Terms and Conditions
    const termsHighConfidence = [
      /\/terms[-_]?(and|&)?[-_]?conditions/,
      /\/terms[-_]?of[-_]?service/,
      /\/terms[-_]?of[-_]?use/,
      /\/tos$/,
      /\/terms$/,
      /\/terms\//,
      /terms[-_]?and[-_]?conditions\.html?$/,
      /terms[-_]?of[-_]?service\.html?$/,
    ];

    // Medium confidence patterns for Terms and Conditions
    const termsMediumConfidence = [
      /\bterms\b/,
      /\btos\b/,
      /user[-_]?agreement/,
      /service[-_]?agreement/,
      /legal[-_]?terms/,
    ];

    // Check high confidence privacy patterns
    if (privacyHighConfidence.some((pattern) => pattern.test(pathname))) {
      return { type: "PRIVACY_POLICY", confidence: "high" };
    }

    // Check high confidence terms patterns
    if (termsHighConfidence.some((pattern) => pattern.test(pathname))) {
      return { type: "TERMS_AND_CONDITIONS", confidence: "high" };
    }

    // Check medium confidence privacy patterns
    if (privacyMediumConfidence.some((pattern) => pattern.test(fullUrl))) {
      // Make sure it's not also matching terms keywords
      if (!termsMediumConfidence.some((pattern) => pattern.test(fullUrl))) {
        return { type: "PRIVACY_POLICY", confidence: "medium" };
      }
    }

    // Check medium confidence terms patterns
    if (termsMediumConfidence.some((pattern) => pattern.test(fullUrl))) {
      // Make sure it's not also matching privacy keywords
      if (!privacyMediumConfidence.some((pattern) => pattern.test(fullUrl))) {
        return { type: "TERMS_AND_CONDITIONS", confidence: "medium" };
      }
    }

    // If both privacy and terms keywords found, it might be a combined legal page
    // In this case, default to UNKNOWN with low confidence
    return { type: "UNKNOWN", confidence: "low" };
  } catch (error) {
    // Invalid URL
    return { type: "UNKNOWN", confidence: "low" };
  }
}

/**
 * Gets a human-readable label for the document type
 * @param type The document type
 * @returns Human-readable label
 */
export function getDocumentTypeLabel(type: DocumentType): string {
  switch (type) {
    case "PRIVACY_POLICY":
      return "Privacy Policy";
    case "TERMS_AND_CONDITIONS":
      return "Terms & Conditions";
    case "UNKNOWN":
      return "Unknown";
    default:
      return "Unknown";
  }
}

/**
 * Gets a color variant for the document type badge
 * @param type The document type
 * @returns Color class or variant
 */
export function getDocumentTypeColor(type: DocumentType): string {
  switch (type) {
    case "PRIVACY_POLICY":
      return "blue";
    case "TERMS_AND_CONDITIONS":
      return "purple";
    case "UNKNOWN":
      return "gray";
    default:
      return "gray";
  }
}
