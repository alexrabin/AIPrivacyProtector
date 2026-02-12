/**
 * In-memory job queue for processing document analyses
 * Processes documents sequentially to respect Ollama's resource constraints
 */

import prisma from "@/lib/prisma";
import {
  processDocumentAnalysis,
  type AnalysisWorkerOptions,
} from "@/lib/queue/workers/analysis-worker";
import { DocumentStatus, JobStatus } from "@/generated/prisma/enums";
import { getSelectedCategories } from "@/app/actions/user-choices";
import { getSelectedModel } from "@/app/actions/settings";

interface QueueItem {
  jobId: string;
  documentIds: string[];
  addedAt: Date;
}

class AnalysisQueue {
  private queue: Map<string, QueueItem> = new Map();
  private processing: boolean = false;
  private currentDocumentId: string | null = null;

  /**
   * Add a job to the queue
   */
  async enqueueJob(jobId: string, documentIds: string[]): Promise<void> {
    console.log(`Enqueueing job ${jobId} with ${documentIds.length} documents`);

    this.queue.set(jobId, {
      jobId,
      documentIds,
      addedAt: new Date(),
    });

    // Start processing if not already processing
    if (!this.processing) {
      this.processNextInQueue();
    }
  }

  /**
   * Process the next job in the queue
   */
  private async processNextInQueue(): Promise<void> {
    if (this.processing) {
      return; // Already processing
    }

    // Get next job from queue
    const entries = Array.from(this.queue.entries());
    if (entries.length === 0) {
      console.log("Queue is empty");
      return;
    }

    const [jobId, queueItem] = entries[0];
    this.processing = true;

    try {
      console.log(`Processing job ${jobId}`);

      // Update job status to PROCESSING
      await prisma.analysisJob.update({
        where: { id: jobId },
        data: { status: JobStatus.PROCESSING },
      });

      // Get user settings for analysis
      const selectedCategories = await getSelectedCategories();
      const selectedModel = await getSelectedModel();

      if (selectedCategories.length === 0) {
        // No categories selected - fail the job
        await this.failJob(
          jobId,
          queueItem.documentIds,
          "No privacy concerns configured",
        );
        this.queue.delete(jobId);
        this.processing = false;
        return this.processNextInQueue();
      }

      // Process each document sequentially
      for (const documentId of queueItem.documentIds) {
        this.currentDocumentId = documentId;

        console.log(`Processing document ${documentId}`);

        const options: AnalysisWorkerOptions = {
          documentId,
          selectedCategories,
          modelName: selectedModel,
        };

        const result = await processDocumentAnalysis(options);

        // Update job counts based on result
        if (result.success) {
          await prisma.analysisJob.update({
            where: { id: jobId },
            data: { completedDocuments: { increment: 1 } },
          });
        } else {
          await prisma.analysisJob.update({
            where: { id: jobId },
            data: { failedDocuments: { increment: 1 } },
          });

          // Check if we should retry
          const document = await prisma.document.findUnique({
            where: { id: documentId },
          });

          if (document && document.retryCount < 2) {
            // Retry logic - requeue for retry
            console.log(
              `Retrying document ${documentId} (attempt ${document.retryCount + 1})`,
            );

            // Reset status to pending for retry
            await prisma.document.update({
              where: { id: documentId },
              data: { status: DocumentStatus.PENDING },
            });

            // Process retry
            const retryResult = await processDocumentAnalysis(options);

            if (retryResult.success) {
              await prisma.analysisJob.update({
                where: { id: jobId },
                data: {
                  completedDocuments: { increment: 1 },
                  failedDocuments: { decrement: 1 },
                },
              });
            }
          }
        }
      }

      this.currentDocumentId = null;

      // Determine final job status
      const job = await prisma.analysisJob.findUnique({
        where: { id: jobId },
        include: { documents: true },
      });

      if (!job) {
        console.error(`Job ${jobId} not found after processing`);
        this.queue.delete(jobId);
        this.processing = false;
        return this.processNextInQueue();
      }

      let finalStatus: JobStatus;
      if (job.failedDocuments === 0) {
        finalStatus = JobStatus.COMPLETED;
      } else if (job.completedDocuments === 0) {
        finalStatus = JobStatus.FAILED;
      } else {
        finalStatus = JobStatus.PARTIAL;
      }

      // Update job with final status
      await prisma.analysisJob.update({
        where: { id: jobId },
        data: {
          status: finalStatus,
          completedAt: new Date(),
        },
      });

      console.log(`Job ${jobId} completed with status: ${finalStatus}`);

      // Remove from queue
      this.queue.delete(jobId);
    } catch (error) {
      console.error(`Error processing job ${jobId}:`, error);

      // Mark job as failed
      await prisma.analysisJob.update({
        where: { id: jobId },
        data: {
          status: JobStatus.FAILED,
          completedAt: new Date(),
        },
      });

      this.queue.delete(jobId);
    } finally {
      this.processing = false;
      this.currentDocumentId = null;

      // Process next job if any
      setTimeout(() => this.processNextInQueue(), 100);
    }
  }

  /**
   * Fail a job and all its documents
   */
  private async failJob(
    jobId: string,
    documentIds: string[],
    error: string,
  ): Promise<void> {
    // Update all documents to failed
    await prisma.document.updateMany({
      where: { id: { in: documentIds } },
      data: {
        status: DocumentStatus.FAILED,
        error,
      },
    });

    // Update job to failed
    await prisma.analysisJob.update({
      where: { id: jobId },
      data: {
        status: JobStatus.FAILED,
        failedDocuments: documentIds.length,
        completedAt: new Date(),
      },
    });
  }

  /**
   * Get queue status
   */
  getStatus() {
    return {
      queueLength: this.queue.size,
      processing: this.processing,
      currentDocumentId: this.currentDocumentId,
    };
  }

  /**
   * Check for orphaned jobs on startup and process them
   */
  async recoverOrphanedJobs(): Promise<void> {
    console.log("Checking for orphaned jobs...");

    // Find jobs that are PENDING or PROCESSING
    const orphanedJobs = await prisma.analysisJob.findMany({
      where: {
        status: {
          in: [JobStatus.PENDING, JobStatus.PROCESSING],
        },
      },
      include: {
        documents: true,
      },
    });

    for (const job of orphanedJobs) {
      console.log(`Found orphaned job ${job.id}, re-enqueueing...`);

      // Reset documents to PENDING
      await prisma.document.updateMany({
        where: {
          jobId: job.id,
          status: DocumentStatus.PROCESSING,
        },
        data: {
          status: DocumentStatus.PENDING,
        },
      });

      // Re-enqueue the job
      const documentIds = job.documents.map((doc) => doc.id);
      await this.enqueueJob(job.id, documentIds);
    }

    if (orphanedJobs.length > 0) {
      console.log(`Recovered ${orphanedJobs.length} orphaned jobs`);
    } else {
      console.log("No orphaned jobs found");
    }
  }
}

// Singleton instance
const analysisQueue = new AnalysisQueue();

export default analysisQueue;
