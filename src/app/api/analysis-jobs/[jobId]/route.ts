/**
 * API endpoint for getting status of a specific analysis job
 * GET: Get job status with document details and results
 */

import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> },
) {
  try {
    const { jobId } = await params;

    if (!jobId) {
      return NextResponse.json(
        { error: "Job ID is required" },
        { status: 400 },
      );
    }

    // Fetch job with all related documents
    const job = await prisma.analysisJob.findUnique({
      where: { id: jobId },
      include: {
        documents: {
          orderBy: {
            createdAt: "asc",
          },
        },
      },
    });

    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Calculate progress percentage
    const totalDocuments = job.totalDocuments;
    const processedDocuments = job.completedDocuments + job.failedDocuments;
    const progressPercentage =
      totalDocuments > 0
        ? Math.round((processedDocuments / totalDocuments) * 100)
        : 0;

    // Parse analysis results for completed documents
    const documentsWithResults = job.documents.map((doc) => {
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
        id: doc.id,
        url: doc.url,
        documentType: doc.documentType,
        status: doc.status,
        progress: doc.progress,
        title: doc.title,
        error: doc.error,
        retryCount: doc.retryCount,
        analysisResult: parsedResult,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      };
    });

    // Determine if job is still processing
    const isProcessing = ["PENDING", "PROCESSING"].includes(job.status);

    return NextResponse.json({
      success: true,
      job: {
        id: job.id,
        status: job.status,
        totalDocuments: job.totalDocuments,
        completedDocuments: job.completedDocuments,
        failedDocuments: job.failedDocuments,
        progressPercentage,
        isProcessing,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
        updatedAt: job.updatedAt,
      },
      documents: documentsWithResults,
    });
  } catch (error) {
    console.error("Error fetching job status:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
