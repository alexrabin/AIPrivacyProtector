"use client";

import React from "react";
import { Card, CardContent } from "@/components/ui/Card";
import type { PrivacyCategory } from "@/lib/constants/privacy-categories";

interface CategoryCardProps {
  category: PrivacyCategory;
  selected: boolean;
  onToggle: (categoryId: string) => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  selected,
  onToggle,
}) => {
  const severityColors = {
    high: "border-l-red-500",
    medium: "border-l-yellow-500",
    low: "border-l-green-500",
  };

  const severityBgColors = {
    high: "bg-red-50 dark:bg-red-950/20",
    medium: "bg-yellow-50 dark:bg-yellow-950/20",
    low: "bg-green-50 dark:bg-green-950/20",
  };

  return (
    <Card
      className={`cursor-pointer transition-all border-l-4 ${severityColors[category.severity]} ${
        selected ? "ring-2 ring-blue-500 shadow-md" : "hover:shadow-md"
      }`}
      padding="md"
    >
      <label className="cursor-pointer flex items-start gap-3">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggle(category.id)}
          className="mt-1 w-4 h-4 sm:w-5 sm:h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500 flex-shrink-0"
        />
        <CardContent className="flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span
                className="text-xl sm:text-2xl"
                role="img"
                aria-label={category.name}
              >
                {category.icon}
              </span>
              <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-gray-100">
                {category.name}
              </h3>
            </div>
            <span
              className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap ${severityBgColors[category.severity]} ${
                category.severity === "high"
                  ? "text-red-800 dark:text-red-300"
                  : category.severity === "medium"
                    ? "text-yellow-800 dark:text-yellow-300"
                    : "text-green-800 dark:text-green-300"
              }`}
            >
              {category.severity}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
            {category.description}
          </p>
        </CardContent>
      </label>
    </Card>
  );
};
