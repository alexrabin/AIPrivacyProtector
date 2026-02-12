"use server";

import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export interface UserChoiceData {
  category: string;
  choice: string;
  value?: string;
}

/**
 * Save user's privacy concern choices to the database
 */
export async function saveUserChoices(
  choices: UserChoiceData[],
): Promise<{ success: boolean; error?: string }> {
  try {
    // Delete existing choices (for single-user setup, we replace all choices)
    await prisma.userChoice.deleteMany({});

    // Insert new choices
    await prisma.userChoice.createMany({
      data: choices.map((choice) => ({
        category: choice.category,
        choice: choice.choice,
        value: choice.value,
        userId: "default", // Single-user setup
      })),
    });

    revalidatePath("/");
    revalidatePath("/analyze");

    return { success: true };
  } catch (error) {
    console.error("Error saving user choices:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save choices",
    };
  }
}

/**
 * Get user's existing privacy concern choices
 */
export async function getUserChoices(): Promise<UserChoiceData[]> {
  try {
    const choices = await prisma.userChoice.findMany({
      where: {
        userId: "default", // Single-user setup
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return choices.map((choice) => ({
      category: choice.category,
      choice: choice.choice,
      value: choice.value || undefined,
    }));
  } catch (error) {
    console.error("Error fetching user choices:", error);
    return [];
  }
}

/**
 * Check if user has any privacy concerns configured
 */
export async function hasUserChoices(): Promise<boolean> {
  try {
    const count = await prisma.userChoice.count({
      where: {
        userId: "default", // Single-user setup
      },
    });
    return count > 0;
  } catch (error) {
    console.error("Error checking user choices:", error);
    return false;
  }
}

/**
 * Get selected category IDs for analysis
 */
export async function getSelectedCategories(): Promise<string[]> {
  try {
    const choices = await prisma.userChoice.findMany({
      where: {
        userId: "default",
        choice: "enabled",
      },
      select: {
        category: true,
      },
    });

    return choices.map((c) => c.category);
  } catch (error) {
    console.error("Error fetching selected categories:", error);
    return [];
  }
}
