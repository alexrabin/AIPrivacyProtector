import { NextRequest, NextResponse } from "next/server";
import { getOllamaClient } from "@/lib/ai/ollama-client";

// GET /api/models - List all available models
export async function GET() {
  try {
    const client = getOllamaClient();
    const models = await client.list();

    return NextResponse.json({
      success: true,
      models: models.models.map((model) => ({
        name: model.name,
        size: model.size,
        modified_at: model.modified_at,
        digest: model.digest,
      })),
    });
  } catch (error) {
    console.error("Error listing models:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to list models",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

// POST /api/models - Pull/download a new model
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { modelName } = body;

    if (!modelName || typeof modelName !== "string") {
      return NextResponse.json(
        { success: false, error: "Model name is required" },
        { status: 400 },
      );
    }

    const client = getOllamaClient();

    // Create a ReadableStream for streaming progress
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const pullStream = await client.pull({
            model: modelName,
            stream: true,
          });

          for await (const part of pullStream) {
            const message = JSON.stringify({
              status: part.status,
              digest: part.digest,
              total: part.total,
              completed: part.completed,
            });
            controller.enqueue(encoder.encode(`data: ${message}\n\n`));
          }

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ status: "success" })}\n\n`,
            ),
          );
          controller.close();
        } catch (error) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                status: "error",
                error: error instanceof Error ? error.message : "Unknown error",
              })}\n\n`,
            ),
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Error pulling model:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to pull model",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

// DELETE /api/models - Delete a model
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const modelName = searchParams.get("model");

    if (!modelName) {
      return NextResponse.json(
        { success: false, error: "Model name is required" },
        { status: 400 },
      );
    }

    const client = getOllamaClient();
    await client.delete({ model: modelName });

    return NextResponse.json({
      success: true,
      message: `Model ${modelName} deleted successfully`,
    });
  } catch (error) {
    console.error("Error deleting model:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to delete model",
        detail: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
