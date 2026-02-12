"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { CategoryCard } from "@/components/CategoryCard";
import { Loading } from "@/components/ui/Spinner";
import { PRIVACY_CATEGORIES } from "@/lib/constants/privacy-categories";
import { saveUserChoices } from "@/app/actions/user-choices";

export default function OnboardingPage() {
  const router = useRouter();
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggleCategory = (categoryId: string) => {
    setSelectedCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  const handleSubmit = async () => {
    if (selectedCategories.size === 0) {
      setError("Please select at least one privacy concern");
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const choices = Array.from(selectedCategories).map((categoryId) => ({
        category: categoryId,
        choice: "enabled",
      }));

      const result = await saveUserChoices(choices);

      if (result.success) {
        router.push("/analyze");
      } else {
        setError(result.error || "Failed to save your preferences");
      }
    } catch (err) {
      setError("An unexpected error occurred");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectAll = () => {
    setSelectedCategories(new Set(PRIVACY_CATEGORIES.map((cat) => cat.id)));
  };

  const handleClearAll = () => {
    setSelectedCategories(new Set());
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading message="Saving your preferences..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 py-6 sm:py-12 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12">
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-gray-100 mb-4">
            Welcome to AI Privacy Protector 🛡️
          </h1>
          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto mb-4">
            Select the privacy concerns that matter most to you. We'll analyze
            privacy policies and terms & conditions to highlight these specific
            areas.
          </p>
          <div className="flex flex-wrap justify-center gap-2 text-sm text-gray-500 dark:text-gray-500">
            <span>📄 Privacy Policies</span>
            <span>•</span>
            <span>📋 Terms & Conditions</span>
            <span>•</span>
            <span>📜 Terms of Service</span>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap justify-center sm:justify-end gap-2 mb-6">
          <Button variant="ghost" size="sm" onClick={handleClearAll}>
            Clear All
          </Button>
          <Button variant="secondary" size="sm" onClick={handleSelectAll}>
            Select All
          </Button>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <p className="text-red-800 dark:text-red-300 text-sm">{error}</p>
          </div>
        )}

        {/* Category Grid */}
        <div className="grid gap-4 mb-8">
          {PRIVACY_CATEGORIES.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              selected={selectedCategories.has(category.id)}
              onToggle={handleToggleCategory}
            />
          ))}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-600 dark:text-gray-400 text-center sm:text-left">
            Selected: {selectedCategories.size} of {PRIVACY_CATEGORIES.length}{" "}
            concerns
          </p>
          <Button
            onClick={handleSubmit}
            disabled={selectedCategories.size === 0}
            size="lg"
            className="w-full sm:w-auto"
          >
            Continue to Analysis →
          </Button>
        </div>
      </div>
    </div>
  );
}
