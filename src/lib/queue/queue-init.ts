/**
 * Queue initialization utility
 * Starts the queue worker and recovers orphaned jobs
 */

import analysisQueue from "@/lib/queue/analysis-queue";

let initialized = false;

/**
 * Initialize the analysis queue
 * This should be called once when the application starts
 */
export async function initializeQueue() {
  if (initialized) {
    console.log("Queue already initialized");
    return;
  }

  console.log("Initializing analysis queue...");

  try {
    // Recover any orphaned jobs from previous sessions
    await analysisQueue.recoverOrphanedJobs();

    initialized = true;
    console.log("Analysis queue initialized successfully");
  } catch (error) {
    console.error("Failed to initialize analysis queue:", error);
  }
}

/**
 * Get the initialization status
 */
export function isQueueInitialized(): boolean {
  return initialized;
}
