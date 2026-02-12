/**
 * Worker for processing document analysis asynchronously
 */

import prisma from "@/lib/prisma";
import { fetchPolicyContent } from "@/lib/fetchers/url-fetcher";
import {
  analyzePolicy,
  analyzePolicyBySections,
} from "@/lib/ai/policy-analyzer";
import { checkOllamaConnection } from "@/lib/ai/ollama-client";
import { DocumentStatus } from "@/generated/prisma/enums";

export interface AnalysisWorkerOptions {
  documentId: string;
  selectedCategories: string[];
  modelName: string;
}

export interface AnalysisWorkerResult {
  success: boolean;
  documentId: string;
  error?: string;
}

/**
 * Process a single document analysis
 * Updates the document status in the database throughout the process
 */
export async function processDocumentAnalysis(
  options: AnalysisWorkerOptions,
): Promise<AnalysisWorkerResult> {
  const { documentId, selectedCategories, modelName } = options;

  try {
    // Get document from database
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      return {
        success: false,
        documentId,
        error: "Document not found",
      };
    }

    // Update status to PROCESSING with initial progress
    await prisma.document.update({
      where: { id: documentId },
      data: { status: DocumentStatus.PROCESSING, progress: 10 },
    });

    // Check Ollama connection
    await prisma.document.update({
      where: { id: documentId },
      data: { progress: 20 },
    });
    const isOllamaAvailable = await checkOllamaConnection();
    if (!isOllamaAvailable) {
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.FAILED,
          error:
            "AI service is not available. Please ensure Ollama is running.",
        },
      });
      return {
        success: false,
        documentId,
        error: "Ollama service not available",
      };
    }

    // Fetch policy content
    await prisma.document.update({
      where: { id: documentId },
      data: { progress: 30 },
    });
    const fetchResult = await fetchPolicyContent(document.url);
    if (!fetchResult.success || !fetchResult.content) {
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: DocumentStatus.FAILED,
          error: fetchResult.error || "Failed to fetch content",
          retryCount: { increment: 1 },
        },
      });
      return {
        success: false,
        documentId,
        error: fetchResult.error || "Failed to fetch content",
      };
    }

    // Store fetched content and title
    await prisma.document.update({
      where: { id: documentId },
      data: {
        fetchedContent: fetchResult.content,
        title: fetchResult.title || extractTitleFromUrl(document.url),
      },
    });

    // Check if content needs to be split into sections
    const wordCount = fetchResult.content.split(/\s+/).length;
    const needsSectionAnalysis = wordCount > 2500;

    // Start analysis phase
    await prisma.document.update({
      where: { id: documentId },
      data: { progress: 50 },
    });

    // Perform analysis with progress tracking
    let analysisResult;
    if (needsSectionAnalysis) {
      analysisResult = await analyzePolicyBySections(
        fetchResult.content,
        selectedCategories,
        modelName,
        async (currentSection: number, totalSections: number) => {
          // Progress from 50% to 95% during analysis
          const analysisProgress = Math.round(
            50 + (currentSection / totalSections) * 45,
          );
          await prisma.document.update({
            where: { id: documentId },
            data: { progress: analysisProgress },
          });
        },
      );
    } else {
      // For single-pass analysis, show intermediate progress
      await prisma.document.update({
        where: { id: documentId },
        data: { progress: 75 },
      });
      analysisResult = await analyzePolicy(
        fetchResult.content,
        selectedCategories,
        modelName,
      );
    }

    // Finalizing
    await prisma.document.update({
      where: { id: documentId },
      data: { progress: 95 },
    });

    // Prepare result object
    const resultData = {
      analysis: analysisResult,
      metadata: {
        wordCount,
        sectioned: needsSectionAnalysis,
        fetchedUrl: fetchResult.url || document.url,
        analyzedAt: new Date().toISOString(),
        modelUsed: modelName,
        categoriesAnalyzed: selectedCategories,
      },
    };

    // Update document with completed analysis
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.COMPLETED,
        progress: 100,
        analysisResult: JSON.stringify(resultData),
        error: null,
      },
    });

    return {
      success: true,
      documentId,
    };
  } catch (error) {
    console.error(`Error processing document ${documentId}:`, error);

    // Update document with error
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.FAILED,
        progress: 0,
        error:
          error instanceof Error
            ? error.message
            : "Unknown error during analysis",
        retryCount: { increment: 1 },
      },
    });

    return {
      success: false,
      documentId,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Extract a reasonable title from URL if no title was found
 */
function extractTitleFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname.replace(/^www\./, "");
    const pathParts = urlObj.pathname.split("/").filter(Boolean);

    if (pathParts.length > 0) {
      const lastPart = pathParts[pathParts.length - 1]
        .replace(/\.(html?|php|aspx?)$/i, "")
        .replace(/[-_]/g, " ")
        .split(" ")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      return `${hostname} - ${lastPart}`;
    }

    return hostname;
  } catch {
    return url;
  }
}
