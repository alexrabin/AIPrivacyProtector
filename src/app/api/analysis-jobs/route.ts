/**
 * API endpoint for creating and managing analysis jobs
 * POST: Create a new batch analysis job with multiple URLs
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { isValidUrl } from "@/lib/fetchers/url-fetcher";
import { detectDocumentType } from "@/lib/utils/document-type-detector";
import {
  DocumentType,
  JobStatus,
  DocumentStatus,
} from "@/generated/prisma/enums";
import analysisQueue from "@/lib/queue/analysis-queue";

const MAX_URLS_PER_BATCH = 10;

interface CreateJobRequest {
  urls: string[];
  userId?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateJobRequest = await request.json();
    const { urls, userId } = body;

    // Validate URLs array
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json(
        { error: "URLs array is required and must not be empty" },
        { status: 400 },
      );
    }

    // Check max batch size
    if (urls.length > MAX_URLS_PER_BATCH) {
      return NextResponse.json(
        {
          error: `Maximum ${MAX_URLS_PER_BATCH} URLs allowed per batch`,
          maxUrls: MAX_URLS_PER_BATCH,
        },
        { status: 400 },
      );
    }

    // Validate each URL
    const invalidUrls: string[] = [];
    urls.forEach((url) => {
      if (typeof url !== "string" || !isValidUrl(url)) {
        invalidUrls.push(url);
      }
    });

    if (invalidUrls.length > 0) {
      return NextResponse.json(
        {
          error: "Invalid URL format",
          invalidUrls,
        },
        { status: 400 },
      );
    }

    // Remove duplicate URLs
    const uniqueUrls = [...new Set(urls)];

    // Create analysis job
    const job = await prisma.analysisJob.create({
      data: {
        userId,
        status: JobStatus.PENDING,
        totalDocuments: uniqueUrls.length,
        completedDocuments: 0,
        failedDocuments: 0,
      },
    });

    // Create document records for each URL
    const documentPromises = uniqueUrls.map(async (url) => {
      const detectionResult = detectDocumentType(url);

      return prisma.document.create({
        data: {
          userId,
          url,
          documentType: detectionResult.type as DocumentType,
          status: DocumentStatus.PENDING,
          jobId: job.id,
        },
      });
    });

    const documents = await Promise.all(documentPromises);
    const documentIds = documents.map((doc) => doc.id);

    // Enqueue the job for processing
    await analysisQueue.enqueueJob(job.id, documentIds);

    // Return job details
    return NextResponse.json({
      success: true,
      jobId: job.id,
      totalDocuments: uniqueUrls.length,
      documents: documents.map((doc) => ({
        id: doc.id,
        url: doc.url,
        documentType: doc.documentType,
        status: doc.status,
      })),
      message: "Job created and queued for processing",
    });
  } catch (error) {
    console.error("Error creating analysis job:", error);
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
 * GET: List all analysis jobs (with optional filtering)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50");

    // Build query
    const where: any = {};
    if (userId) {
      where.userId = userId;
    }
    if (status) {
      where.status = status;
    }

    // Fetch jobs
    const jobs = await prisma.analysisJob.findMany({
      where,
      include: {
        documents: {
          select: {
            id: true,
            url: true,
            documentType: true,
            status: true,
            progress: true,
            title: true,
            error: true,
            analysisResult: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
    });

    return NextResponse.json({
      success: true,
      jobs: jobs.map((job) => ({
        id: job.id,
        status: job.status,
        totalDocuments: job.totalDocuments,
        completedDocuments: job.completedDocuments,
        failedDocuments: job.failedDocuments,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        documents: job.documents.map((doc) => {
          let parsedResult = null;
          if (doc.analysisResult) {
            try {
              parsedResult = JSON.parse(doc.analysisResult);
            } catch (error) {
              console.error(
                `Failed to parse analysis result for document ${doc.id}`,
              );
            }
          }
          return {
            ...doc,
            analysisResult: parsedResult,
          };
        }),
      })),
    });
  } catch (error) {
    console.error("Error fetching analysis jobs:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
