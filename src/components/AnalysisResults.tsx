"use client";

import React, { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import type { CategoryAnalysis } from "@/lib/ai/policy-analyzer";
import { getDocumentTypeLabel } from "@/lib/utils/document-type-detector";

interface AnalysisResultsProps {
  analyses: CategoryAnalysis[];
  overallSummary: string;
  url: string;
  documentType?: string;
  documentTitle?: string;
}

export const AnalysisResults: React.FC<AnalysisResultsProps> = ({
  analyses,
  overallSummary,
  url,
  documentType,
  documentTitle,
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );

  const toggleCategory = (categoryId: string) => {
    setExpandedCategories((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  const foundCount = analyses.filter((a) => a.found).length;
  const highSeverityCount = analyses.filter(
    (a) => a.found && a.severity === "high",
  ).length;

  const severityBadgeVariant = (severity: string) => {
    switch (severity) {
      case "high":
        return "danger";
      case "medium":
        return "warning";
      case "low":
        return "success";
      default:
        return "neutral";
    }
  };

  const confidenceColor = (confidence: number) => {
    if (confidence >= 80) return "text-green-600 dark:text-green-400";
    if (confidence >= 50) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card className="bg-linear-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-200 dark:border-blue-800">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Analysis Summary</CardTitle>
            {documentType && documentType !== "UNKNOWN" && (
              <Badge
                variant={documentType === "PRIVACY_POLICY" ? "info" : "neutral"}
              >
                {getDocumentTypeLabel(documentType as any)}
              </Badge>
            )}
          </div>
          {documentTitle && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {documentTitle}
            </p>
          )}
        </CardHeader>
        <CardContent>
          <p className="text-gray-700 dark:text-gray-300 mb-4">
            {overallSummary}
          </p>
          <div className="flex flex-wrap gap-4 text-sm">
            <div>
              <span className="text-gray-600 dark:text-gray-400">
                Analyzed URL:
              </span>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 text-blue-600 dark:text-blue-400 hover:underline"
              >
                {new URL(url).hostname}
              </a>
            </div>
            <div>
              <span className="text-gray-600 dark:text-gray-400">
                Concerns Found:
              </span>
              <span className="ml-2 font-semibold">
                {foundCount} / {analyses.length}
              </span>
            </div>
            {highSeverityCount > 0 && (
              <div>
                <Badge variant="danger" className="ml-2">
                  {highSeverityCount} High Severity
                </Badge>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Individual Category Results */}
      <div className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-gray-100">
          Detailed Findings
        </h2>

        {analyses.map((analysis) => {
          const isExpanded = expandedCategories.has(analysis.categoryId);

          return (
            <Card
              key={analysis.categoryId}
              className={`transition-all ${
                analysis.found
                  ? "border-l-4 " +
                    (analysis.severity === "high"
                      ? "border-l-red-500"
                      : analysis.severity === "medium"
                        ? "border-l-yellow-500"
                        : "border-l-green-500")
                  : "opacity-60"
              }`}
            >
              <CardContent>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-gray-100">
                        {analysis.categoryName}
                      </h3>
                      {analysis.found ? (
                        <Badge
                          variant={severityBadgeVariant(analysis.severity)}
                        >
                          {analysis.severity}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">Not Found</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                      <span>Confidence:</span>
                      <span
                        className={`font-medium ${confidenceColor(analysis.confidence)}`}
                      >
                        {analysis.confidence}%
                      </span>
                    </div>
                  </div>

                  {analysis.found && analysis.excerpts.length > 0 && (
                    <button
                      onClick={() => toggleCategory(analysis.categoryId)}
                      className="text-blue-600 dark:text-blue-400 hover:underline text-sm whitespace-nowrap"
                    >
                      {isExpanded ? "Hide" : "Show"} excerpts
                    </button>
                  )}
                </div>

                <p className="text-sm sm:text-base text-gray-700 dark:text-gray-300 mb-3">
                  {analysis.summary}
                </p>

                {isExpanded && analysis.excerpts.length > 0 && (
                  <div className="mt-4 space-y-2 pt-3 border-t">
                    <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-400">
                      Relevant excerpts from the policy:
                    </p>
                    {analysis.excerpts.map((excerpt, index) => (
                      <blockquote
                        key={index}
                        className="pl-3 sm:pl-4 border-l-2 border-gray-300 dark:border-gray-600 text-xs sm:text-sm italic text-gray-600 dark:text-gray-400 leading-relaxed"
                      >
                        "{excerpt}"
                      </blockquote>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
