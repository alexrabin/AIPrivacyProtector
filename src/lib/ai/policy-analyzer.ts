import { getOllamaClient, getModelName } from "./ollama-client";
import type { PrivacyCategory } from "@/lib/constants/privacy-categories";
import { getCategoryById } from "@/lib/constants/privacy-categories";
import {
  splitContentIntoSections,
  type ContentSection,
} from "@/lib/utils/content-splitter";

export interface CategoryAnalysis {
  categoryId: string;
  categoryName: string;
  found: boolean;
  severity: "high" | "medium" | "low";
  summary: string;
  excerpts: string[];
  confidence: number;
}

export interface PolicyAnalysisResult {
  analyses: CategoryAnalysis[];
  overallSummary: string;
  analyzedAt: Date;
  error?: string;
}

/**
 * Analyze a privacy policy text against user's selected privacy concerns
 */
export async function analyzePolicy(
  policyText: string,
  selectedCategoryIds: string[],
  modelName?: string,
): Promise<PolicyAnalysisResult> {
  try {
    const client = getOllamaClient();
    const model = modelName || getModelName();

    // Get category details
    const categories = selectedCategoryIds
      .map((id) => getCategoryById(id))
      .filter((cat): cat is PrivacyCategory => cat !== undefined);

    if (categories.length === 0) {
      return {
        analyses: [],
        overallSummary: "No categories selected for analysis.",
        analyzedAt: new Date(),
        error: "No valid categories provided",
      };
    }

    // Truncate policy text if too long (max ~4000 words for context)
    const truncatedText = truncateText(policyText, 4000);

    // Build the analysis prompt
    const prompt = buildAnalysisPrompt(truncatedText, categories);

    // Call Ollama API
    const response = await client.chat({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are an expert privacy policy analyzer. Analyze privacy policies and identify specific concerns. Always respond with valid JSON only, no additional text.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      format: "json",
      options: {
        temperature: 0.3, // Lower temperature for more consistent analysis
        num_predict: 2000,
      },
    });

    // Parse the response
    const analysis = parseAnalysisResponse(
      response.message.content,
      categories,
    );

    return {
      analyses: analysis.analyses,
      overallSummary: analysis.overallSummary,
      analyzedAt: new Date(),
    };
  } catch (error) {
    console.error("Error analyzing policy:", error);
    return {
      analyses: [],
      overallSummary: "Failed to analyze the policy.",
      analyzedAt: new Date(),
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}

/**
 * Build the analysis prompt for Ollama
 */
function buildAnalysisPrompt(
  policyText: string,
  categories: PrivacyCategory[],
): string {
  const categoriesDescription = categories
    .map(
      (cat) =>
        `- ${cat.name}: ${cat.description} (Keywords: ${cat.keywords.slice(0, 5).join(", ")})`,
    )
    .join("\n");

  return `Analyze the following privacy policy text and identify information about these specific privacy concerns:

${categoriesDescription}

For each concern, determine:
1. Whether it is addressed in the policy (found: true/false)
2. The severity level if found (high/medium/low)
3. A brief summary (2-3 sentences) of what the policy says
4. 1-3 relevant excerpts (short quotes) from the policy
5. Your confidence level (0-100)

Privacy Policy Text:
"""
${policyText}
"""

Respond with ONLY a JSON object in this exact format:
{
  "analyses": [
    {
      "categoryId": "category-id-here",
      "found": true,
      "severity": "high",
      "summary": "Brief summary here",
      "excerpts": ["Quote 1", "Quote 2"],
      "confidence": 85
    }
  ],
  "overallSummary": "Overall assessment of the privacy policy in 2-3 sentences"
}`;
}

/**
 * Parse Ollama response into structured analysis
 */
function parseAnalysisResponse(
  responseText: string,
  categories: PrivacyCategory[],
): {
  analyses: CategoryAnalysis[];
  overallSummary: string;
} {
  try {
    const parsed = JSON.parse(responseText);

    const analyses: CategoryAnalysis[] = categories.map((category) => {
      const analysis = parsed.analyses?.find(
        (a: any) => a.categoryId === category.id,
      );

      if (analysis) {
        return {
          categoryId: category.id,
          categoryName: category.name,
          found: Boolean(analysis.found),
          severity: validateSeverity(analysis.severity) || category.severity,
          summary: String(analysis.summary || "No information found."),
          excerpts: Array.isArray(analysis.excerpts)
            ? analysis.excerpts.slice(0, 3).map(String)
            : [],
          confidence:
            typeof analysis.confidence === "number"
              ? Math.min(100, Math.max(0, analysis.confidence))
              : 50,
        };
      }

      // Default response if category not analyzed
      return {
        categoryId: category.id,
        categoryName: category.name,
        found: false,
        severity: "low",
        summary: "This concern was not clearly addressed in the policy.",
        excerpts: [],
        confidence: 0,
      };
    });

    return {
      analyses,
      overallSummary: String(parsed.overallSummary || "Analysis completed."),
    };
  } catch (error) {
    console.error("Error parsing analysis response:", error);

    // Return default analyses if parsing fails
    return {
      analyses: categories.map((cat) => ({
        categoryId: cat.id,
        categoryName: cat.name,
        found: false,
        severity: "low",
        summary: "Unable to analyze this concern due to parsing error.",
        excerpts: [],
        confidence: 0,
      })),
      overallSummary: "Analysis completed with errors. Please try again.",
    };
  }
}

/**
 * Validate severity value
 */
function validateSeverity(severity: any): "high" | "medium" | "low" | null {
  if (["high", "medium", "low"].includes(severity)) {
    return severity as "high" | "medium" | "low";
  }
  return null;
}

/**
 * Truncate text to approximately N words
 */
function truncateText(text: string, maxWords: number): string {
  const words = text.split(/\s+/);
  if (words.length <= maxWords) {
    return text;
  }
  return words.slice(0, maxWords).join(" ") + "...";
}

/**
 * Analyze a privacy policy by splitting it into sections and processing each
 * This is recommended for large documents to avoid context limits
 */
export async function analyzePolicyBySections(
  policyText: string,
  selectedCategoryIds: string[],
  modelName?: string,
  onProgress?: (currentSection: number, totalSections: number) => void,
): Promise<PolicyAnalysisResult> {
  try {
    const client = getOllamaClient();
    const model = modelName || getModelName();

    // Get category details
    const categories = selectedCategoryIds
      .map((id) => getCategoryById(id))
      .filter((cat): cat is PrivacyCategory => cat !== undefined);

    if (categories.length === 0) {
      return {
        analyses: [],
        overallSummary: "No categories selected for analysis.",
        analyzedAt: new Date(),
        error: "No valid categories provided",
      };
    }

    // Split content into sections
    const { sections, totalWordCount, totalSections } =
      splitContentIntoSections(policyText);

    console.log(
      `Analyzing policy in ${totalSections} sections (${totalWordCount} words total)`,
    );

    // Initialize aggregated results for each category
    const aggregatedResults = new Map<
      string,
      {
        found: boolean;
        severities: string[];
        summaries: string[];
        excerpts: string[];
        confidences: number[];
      }
    >();

    categories.forEach((cat) => {
      aggregatedResults.set(cat.id, {
        found: false,
        severities: [],
        summaries: [],
        excerpts: [],
        confidences: [],
      });
    });

    // Process each section sequentially
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];

      // Report progress
      if (onProgress) {
        onProgress(i + 1, totalSections);
      }

      console.log(
        `Processing section ${section.id}/${totalSections} (${section.wordCount} words)`,
      );

      // Analyze this section
      const prompt = buildAnalysisPrompt(section.content, categories);

      const response = await client.chat({
        model,
        messages: [
          {
            role: "system",
            content:
              "You are an expert privacy policy analyzer. Analyze privacy policies and identify specific concerns. Always respond with valid JSON only, no additional text.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        format: "json",
        options: {
          temperature: 0.3,
          num_predict: 2000,
        },
      });

      // Parse section results
      const sectionAnalysis = parseAnalysisResponse(
        response.message.content,
        categories,
      );

      // Aggregate results
      sectionAnalysis.analyses.forEach((analysis) => {
        const agg = aggregatedResults.get(analysis.categoryId);
        if (agg) {
          if (analysis.found) {
            agg.found = true;
            agg.severities.push(analysis.severity);
            agg.summaries.push(analysis.summary);
            agg.excerpts.push(...analysis.excerpts);
            agg.confidences.push(analysis.confidence);
          }
        }
      });
    }

    // Compile final results from aggregated data
    const finalAnalyses: CategoryAnalysis[] = categories.map((category) => {
      const agg = aggregatedResults.get(category.id)!;

      if (!agg.found) {
        return {
          categoryId: category.id,
          categoryName: category.name,
          found: false,
          severity: "low",
          summary: "This concern was not found in the policy.",
          excerpts: [],
          confidence: 0,
        };
      }

      // Determine overall severity (take highest)
      const severity = agg.severities.includes("high")
        ? "high"
        : agg.severities.includes("medium")
          ? "medium"
          : "low";

      // Combine summaries
      const combinedSummary =
        agg.summaries.length > 1
          ? `Found across ${agg.summaries.length} sections. ` +
            agg.summaries.join(" ")
          : agg.summaries[0] || "Information found in policy.";

      // Take unique excerpts (limit to 5 most relevant)
      const uniqueExcerpts = Array.from(new Set(agg.excerpts)).slice(0, 5);

      // Average confidence
      const avgConfidence =
        agg.confidences.reduce((a, b) => a + b, 0) / agg.confidences.length;

      return {
        categoryId: category.id,
        categoryName: category.name,
        found: true,
        severity,
        summary: combinedSummary.substring(0, 500), // Limit summary length
        excerpts: uniqueExcerpts,
        confidence: Math.round(avgConfidence),
      };
    });

    // Generate overall summary
    const foundCount = finalAnalyses.filter((a) => a.found).length;
    const highSeverityCount = finalAnalyses.filter(
      (a) => a.found && a.severity === "high",
    ).length;

    const overallSummary =
      totalSections > 1
        ? `Analyzed ${totalSections} sections of the policy (${totalWordCount} words). Found ${foundCount} of ${categories.length} concerns` +
          (highSeverityCount > 0
            ? `, including ${highSeverityCount} high-severity items.`
            : ".")
        : `Found ${foundCount} of ${categories.length} concerns in the policy.`;

    return {
      analyses: finalAnalyses,
      overallSummary,
      analyzedAt: new Date(),
    };
  } catch (error) {
    console.error("Error analyzing policy by sections:", error);
    return {
      analyses: [],
      overallSummary: "Failed to analyze the policy.",
      analyzedAt: new Date(),
      error: error instanceof Error ? error.message : "Unknown error occurred",
    };
  }
}
