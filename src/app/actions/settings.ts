"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

/**
 * Get user settings
 */
export async function getSettings() {
  try {
    let settings = await prisma.settings.findUnique({
      where: { userId: "default" },
    });

    // Create default settings if they don't exist
    if (!settings) {
      settings = await prisma.settings.create({
        data: {
          userId: "default",
          modelName: process.env.OLLAMA_MODEL || "llama3.2",
          autoUpdate: false,
        },
      });
    }

    return settings;
  } catch (error) {
    console.error("Error getting settings:", error);
    return {
      id: "default",
      userId: "default",
      modelName: process.env.OLLAMA_MODEL || "llama3.2",
      autoUpdate: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}

/**
 * Update selected model
 */
export async function updateModelSelection(
  modelName: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    await prisma.settings.upsert({
      where: { userId: "default" },
      update: { modelName },
      create: {
        userId: "default",
        modelName,
        autoUpdate: false,
      },
    });

    revalidatePath("/settings");
    revalidatePath("/analyze");

    return { success: true };
  } catch (error) {
    console.error("Error updating model selection:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update model",
    };
  }
}

/**
 * Get the currently selected model name
 */
export async function getSelectedModel(): Promise<string> {
  try {
    const settings = await getSettings();
    return settings.modelName;
  } catch (error) {
    console.error("Error getting selected model:", error);
    return process.env.OLLAMA_MODEL || "llama3.2";
  }
}
