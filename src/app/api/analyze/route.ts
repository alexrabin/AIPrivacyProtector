import { NextRequest, NextResponse } from "next/server";
import { fetchPolicyContent, isValidUrl } from "@/lib/fetchers/url-fetcher";
import {
  analyzePolicy,
  analyzePolicyBySections,
} from "@/lib/ai/policy-analyzer";
import { getSelectedCategories } from "@/app/actions/user-choices";
import { getSelectedModel } from "@/app/actions/settings";
import { checkOllamaConnection } from "@/lib/ai/ollama-client";
import { splitContentIntoSections } from "@/lib/utils/content-splitter";

export const maxDuration = 120; // 120 seconds timeout for large documents

interface AnalyzeRequest {
  url: string;
  stream?: boolean; // Enable streaming progress updates
}

export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body: AnalyzeRequest = await request.json();
    const { url } = body;

    // Validate URL
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "URL is required" }, { status: 400 });
    }

    if (!isValidUrl(url)) {
      return NextResponse.json(
        { error: "Invalid URL format" },
        { status: 400 },
      );
    }

    // Check Ollama connection
    const isOllamaAvailable = await checkOllamaConnection();
    if (!isOllamaAvailable) {
      return NextResponse.json(
        {
          error:
            "AI service is not available. Please ensure Ollama is running.",
          detail:
            "The Ollama service could not be reached. Check your Docker setup.",
        },
        { status: 503 },
      );
    }

    // Get user's selected categories
    const selectedCategories = await getSelectedCategories();
    if (selectedCategories.length === 0) {
      return NextResponse.json(
        {
          error:
            "No privacy concerns configured. Please complete onboarding first.",
        },
        { status: 400 },
      );
    }

    // Get selected AI model
    const selectedModel = await getSelectedModel();

    // Fetch policy content
    const fetchResult = await fetchPolicyContent(url);
    if (!fetchResult.success || !fetchResult.content) {
      return NextResponse.json(
        {
          error: "Failed to fetch policy content",
          detail: fetchResult.error || "Unknown error",
        },
        { status: 400 },
      );
    }

    // Check if content needs to be split into sections
    const wordCount = fetchResult.content.split(/\s+/).length;
    const needsSectionAnalysis = wordCount > 2500;

    // If streaming is requested and content is large, use streaming response
    if (body.stream && needsSectionAnalysis) {
      return streamingSectionAnalysis(
        fetchResult.content,
        selectedCategories,
        selectedModel,
        fetchResult.url || url,
      );
    }

    // Decide which analysis method to use
    const analysisResult = needsSectionAnalysis
      ? await analyzePolicyBySections(
          fetchResult.content,
          selectedCategories,
          selectedModel,
        )
      : await analyzePolicy(
          fetchResult.content,
          selectedCategories,
          selectedModel,
        );

    // Return the analysis
    return NextResponse.json({
      success: true,
      url: fetchResult.url || url,
      analysis: analysisResult,
      sectioned: needsSectionAnalysis,
      wordCount,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error in analyze API:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

/**
 * Stream section-by-section analysis with progress updates
 */
async function streamingSectionAnalysis(
  content: string,
  selectedCategories: string[],
  selectedModel: string,
  url: string,
) {
  const encoder = new TextEncoder();
  let aborted = false;

  const stream = new ReadableStream({
    async start(controller) {
      try {
        // Send initial information
        const { sections, totalSections, totalWordCount } =
          splitContentIntoSections(content);

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "init",
              totalSections,
              totalWordCount,
            })}\n\n`,
          ),
        );

        // Analyze using section-based approach with progress callback
        const analysisResult = await analyzePolicyBySections(
          content,
          selectedCategories,
          selectedModel,
          (currentSection, totalSections) => {
            // Check if stream was cancelled
            if (aborted) {
              throw new Error("Analysis cancelled by client");
            }

            // Send progress update
            try {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    type: "progress",
                    currentSection,
                    totalSections,
                    percentage: Math.round(
                      (currentSection / totalSections) * 100,
                    ),
                  })}\n\n`,
                ),
              );
            } catch (err) {
              // Client disconnected, mark as aborted
              aborted = true;
              throw new Error("Client disconnected");
            }
          },
        );

        // Check one more time before sending final results
        if (aborted) {
          controller.close();
          return;
        }

        // Send final results
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "complete",
              success: true,
              url,
              analysis: analysisResult,
              timestamp: new Date().toISOString(),
            })}\n\n`,
          ),
        );

        controller.close();
      } catch (error) {
        // Only send error if not aborted by client
        if (
          !aborted &&
          error instanceof Error &&
          error.message !== "Client disconnected"
        ) {
          try {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({
                  type: "error",
                  error:
                    error instanceof Error ? error.message : "Unknown error",
                })}\n\n`,
              ),
            );
          } catch (err) {
            // Client disconnected, nothing to do
          }
        }
        controller.close();
      }
    },
    cancel() {
      // Mark as aborted when client cancels
      aborted = true;
      console.log("Client cancelled the stream");
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

// Health check endpoint
export async function GET() {
  try {
    const isOllamaAvailable = await checkOllamaConnection();

    return NextResponse.json({
      status: "ok",
      ollamaAvailable: isOllamaAvailable,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        error: "Failed to check service health",
      },
      { status: 500 },
    );
  }
}
