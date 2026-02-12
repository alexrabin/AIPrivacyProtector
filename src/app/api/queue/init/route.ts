/**
 * API endpoint for queue initialization
 */

import { NextResponse } from "next/server";
import { initializeQueue } from "@/lib/queue/queue-init";

export async function GET() {
  try {
    await initializeQueue();

    return NextResponse.json({
      success: true,
      message: "Queue initialized successfully",
    });
  } catch (error) {
    console.error("Failed to initialize queue:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
