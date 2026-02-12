"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Loading } from "@/components/ui/Spinner";
import { Badge } from "@/components/ui/Badge";
import { AnalysisResults } from "@/components/AnalysisResults";
import { getUserChoices } from "@/app/actions/user-choices";
import { getCategoryById } from "@/lib/constants/privacy-categories";
import type { PolicyAnalysisResult } from "@/lib/ai/policy-analyzer";
import {
  detectDocumentType,
  getDocumentTypeLabel,
  getDocumentTypeColor,
} from "@/lib/utils/document-type-detector";

interface UrlInput {
  id: string;
  url: string;
  detectedType?: string;
  confidence?: string;
}

interface JobDocument {
  id: string;
  url: string;
  documentType: string;
  status: string;
  progress: number;
  title?: string;
  error?: string;
  analysisResult?: {
    analysis: PolicyAnalysisResult;
    metadata: any;
  };
}

interface JobStatus {
  id: string;
  status: string;
  totalDocuments: number;
  completedDocuments: number;
  failedDocuments: number;
  progressPercentage: number;
  isProcessing: boolean;
}

export default function AnalyzePage() {
  const router = useRouter();
  const [urls, setUrls] = useState<UrlInput[]>([
    { id: crypto.randomUUID(), url: "" },
  ]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [currentJobId, setCurrentJobId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [documents, setDocuments] = useState<JobDocument[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [userConcerns, setUserConcerns] = useState<
    Array<{ id: string; name: string; icon: string }>
  >([]);
  const pollingIntervalRef = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadUserConcerns();
  }, []);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Poll for job status when analyzing
  useEffect(() => {
    if (currentJobId && isAnalyzing) {
      pollJobStatus();
      pollingIntervalRef.current = setInterval(pollJobStatus, 2000);
      return () => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
        }
      };
    }
  }, [currentJobId, isAnalyzing]);

  const loadUserConcerns = async () => {
    const choices = await getUserChoices();
    const concerns = choices
      .map((choice) => {
        const category = getCategoryById(choice.category);
        return category
          ? {
              id: category.id,
              name: category.name,
              icon: category.icon,
            }
          : null;
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);

    setUserConcerns(concerns);
  };

  const addUrlField = () => {
    setUrls([...urls, { id: crypto.randomUUID(), url: "" }]);
  };

  const removeUrlField = (id: string) => {
    if (urls.length > 1) {
      setUrls(urls.filter((u) => u.id !== id));
    }
  };

  const updateUrl = (id: string, value: string) => {
    setUrls(
      urls.map((u) => {
        if (u.id === id) {
          // Detect document type on URL change
          if (value.trim()) {
            const detection = detectDocumentType(value);
            return {
              ...u,
              url: value,
              detectedType: detection.type,
              confidence: detection.confidence,
            };
          }
          return { ...u, url: value, detectedType: undefined };
        }
        return u;
      }),
    );
  };

  const pollJobStatus = async () => {
    if (!currentJobId) return;

    try {
      const response = await fetch(`/api/analysis-jobs/${currentJobId}`);
      const data = await response.json();

      if (data.success) {
        setJobStatus(data.job);
        setDocuments(data.documents);

        // Check if job is complete
        if (!data.job.isProcessing) {
          setIsAnalyzing(false);
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        }
      }
    } catch (err) {
      console.error("Failed to poll job status:", err);
    }
  };

  const handleAnalyze = async () => {
    // Validate URLs
    const validUrls = urls.filter((u) => u.url.trim()).map((u) => u.url.trim());

    if (validUrls.length === 0) {
      setError("Please enter at least one URL");
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setJobStatus(null);
    setDocuments([]);

    try {
      const response = await fetch("/api/analysis-jobs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ urls: validUrls }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create analysis job");
      }

      setCurrentJobId(data.jobId);
      setJobStatus({
        id: data.jobId,
        status: "PENDING",
        totalDocuments: data.totalDocuments,
        completedDocuments: 0,
        failedDocuments: 0,
        progressPercentage: 0,
        isProcessing: true,
      });
      setDocuments(data.documents);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred",
      );
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setUrls([{ id: crypto.randomUUID(), url: "" }]);
    setCurrentJobId(null);
    setJobStatus(null);
    setDocuments([]);
    setError(null);
    setIsAnalyzing(false);
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "success";
      case "FAILED":
        return "error";
      case "PROCESSING":
        return "info";
      default:
        return "default";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "✓";
      case "FAILED":
        return "✗";
      case "PROCESSING":
        return "⟳";
      default:
        return "○";
    }
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 py-4 sm:py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              AI Privacy & Terms Analyzer 🛡️
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
              Enter privacy policy or terms & conditions URLs to analyze
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/history")}
            >
              📋 History
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/settings")}
            >
              ⚙️ Settings
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/onboarding")}
            >
              Edit Concerns
            </Button>
          </div>
        </div>

        {/* Selected Concerns Display */}
        {userConcerns.length > 0 && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-base">
                Your Active Privacy Concerns
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {userConcerns.map((concern) => (
                  <Badge key={concern.id} variant="info">
                    {concern.icon} {concern.name}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* URL Input Section */}
        {!jobStatus && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-base">Add Document URLs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {urls.map((urlInput, index) => (
                  <div
                    key={urlInput.id}
                    className="flex flex-col sm:flex-row gap-2 items-start"
                  >
                    <div className="flex-1 w-full">
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={urlInput.url}
                          onChange={(e) =>
                            updateUrl(urlInput.id, e.target.value)
                          }
                          placeholder="https://example.com/privacy-policy"
                          className="flex-1 px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                          disabled={isAnalyzing}
                        />
                        {urls.length > 1 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeUrlField(urlInput.id)}
                            disabled={isAnalyzing}
                          >
                            ✕
                          </Button>
                        )}
                      </div>
                      {urlInput.detectedType &&
                        urlInput.detectedType !== "UNKNOWN" && (
                          <div className="mt-1 ml-1">
                            <Badge
                              variant={
                                urlInput.detectedType === "PRIVACY_POLICY"
                                  ? "info"
                                  : "neutral"
                              }
                              size="sm"
                            >
                              {getDocumentTypeLabel(
                                urlInput.detectedType as any,
                              )}{" "}
                              {urlInput.confidence === "high"
                                ? "✓"
                                : urlInput.confidence === "medium"
                                  ? "~"
                                  : "?"}
                            </Badge>
                          </div>
                        )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  variant="secondary"
                  onClick={addUrlField}
                  disabled={isAnalyzing || urls.length >= 10}
                  size="sm"
                >
                  + Add Another URL
                </Button>
                <div className="flex-1"></div>
                <Button
                  onClick={handleAnalyze}
                  disabled={isAnalyzing || urls.every((u) => !u.url.trim())}
                  size="lg"
                >
                  {isAnalyzing
                    ? "Processing..."
                    : `Analyze ${urls.filter((u) => u.url.trim()).length} Document${urls.filter((u) => u.url.trim()).length !== 1 ? "s" : ""}`}
                </Button>
              </div>
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                Examples: https://policies.google.com/privacy,
                https://example.com/terms-of-service (max 10 URLs)
              </p>
            </CardContent>
          </Card>
        )}

        {/* Error Display */}
        {error && (
          <Card className="mb-6 border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <span className="text-2xl">⚠️</span>
                <div className="flex-1">
                  <h3 className="font-semibold text-red-900 dark:text-red-300 mb-1">
                    Analysis Error
                  </h3>
                  <p className="text-red-800 dark:text-red-400 text-sm">
                    {error}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setError(null)}
                >
                  Dismiss
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Job Progress */}
        {jobStatus && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Analysis Progress</span>
                <Badge variant={getStatusColor(jobStatus.status) as any}>
                  {jobStatus.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <div className="mb-2 flex justify-between items-center text-sm">
                  <span className="text-gray-600 dark:text-gray-400">
                    {jobStatus.completedDocuments + jobStatus.failedDocuments}{" "}
                    of {jobStatus.totalDocuments} documents processed
                  </span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {jobStatus.progressPercentage}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-blue-600 dark:bg-blue-500 h-2.5 rounded-full transition-all duration-300"
                    style={{ width: `${jobStatus.progressPercentage}%` }}
                  />
                </div>
              </div>

              {/* Document Status List */}
              <div className="space-y-2">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-col gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">
                        {getStatusIcon(doc.status)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm truncate">
                            {doc.title || new URL(doc.url).hostname}
                          </span>
                          <Badge
                            variant={
                              doc.documentType === "PRIVACY_POLICY"
                                ? "info"
                                : "neutral"
                            }
                            size="sm"
                          >
                            {getDocumentTypeLabel(doc.documentType as any)}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {doc.url}
                        </p>
                        {doc.error && (
                          <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                            {doc.error}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {doc.status === "PROCESSING" && doc.progress > 0 && (
                          <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                            {doc.progress}%
                          </span>
                        )}
                        <Badge
                          variant={getStatusColor(doc.status) as any}
                          size="sm"
                        >
                          {doc.status}
                        </Badge>
                      </div>
                    </div>

                    {/* Per-document progress bar */}
                    {doc.status === "PROCESSING" && doc.progress > 0 && (
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-blue-600 dark:bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${doc.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {!jobStatus.isProcessing && (
                <div className="mt-4 flex justify-center">
                  <Button variant="secondary" onClick={handleReset}>
                    Analyze More Documents
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Analysis Results */}
        {documents
          .filter((doc) => doc.status === "COMPLETED" && doc.analysisResult)
          .map((doc) => (
            <div key={doc.id} className="mb-6">
              <AnalysisResults
                analyses={doc.analysisResult!.analysis.analyses}
                overallSummary={doc.analysisResult!.analysis.overallSummary}
                url={doc.url}
                documentType={doc.documentType}
                documentTitle={doc.title}
              />
            </div>
          ))}

        {/* Empty State */}
        {!jobStatus && !isAnalyzing && !error && userConcerns.length === 0 && (
          <Card className="text-center py-12">
            <CardContent>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                No privacy concerns configured. Please set up your concerns
                first.
              </p>
              <Button onClick={() => router.push("/onboarding")}>
                Configure Concerns
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
