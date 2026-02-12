"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Loading } from "@/components/ui/Spinner";
import { AnalysisResults } from "@/components/AnalysisResults";
import { getDocumentTypeLabel } from "@/lib/utils/document-type-detector";

interface Document {
  id: string;
  url: string;
  documentType: string;
  status: string;
  progress?: number;
  title?: string;
  error?: string;
  analysisResult?: any;
}

interface Job {
  id: string;
  status: string;
  totalDocuments: number;
  completedDocuments: number;
  failedDocuments: number;
  createdAt: string;
  completedAt?: string;
  documents: Document[];
}

export default function HistoryPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
  const [expandedDocuments, setExpandedDocuments] = useState<Set<string>>(
    new Set(),
  );

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analysis-jobs?limit=50");
      const data = await response.json();

      if (data.success) {
        setJobs(data.jobs);
      } else {
        setError("Failed to load history");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const toggleJob = (jobId: string) => {
    setExpandedJobs((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(jobId)) {
        newSet.delete(jobId);
      } else {
        newSet.add(jobId);
      }
      return newSet;
    });
  };

  const toggleDocument = (docId: string) => {
    setExpandedDocuments((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(docId)) {
        newSet.delete(docId);
      } else {
        newSet.add(docId);
      }
      return newSet;
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "success";
      case "FAILED":
        return "error";
      case "PROCESSING":
        return "info";
      case "PARTIAL":
        return "warning";
      default:
        return "default";
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loading message="Loading analysis history..." size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 py-4 sm:py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Analysis History 📋
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
              View your past document analyses
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/analyze")}
            >
              ← Back to Analyze
            </Button>
            <Button variant="secondary" size="sm" onClick={loadHistory}>
              🔄 Refresh
            </Button>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <Card className="mb-6 border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <span className="text-2xl">⚠️</span>
                <div className="flex-1">
                  <h3 className="font-semibold text-red-900 dark:text-red-300 mb-1">
                    Error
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

        {/* Jobs List */}
        {jobs.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                No analysis history yet. Start by analyzing some documents!
              </p>
              <Button onClick={() => router.push("/analyze")}>
                Analyze Documents
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <Card key={job.id}>
                <CardHeader>
                  <div
                    className="flex items-center justify-between cursor-pointer"
                    onClick={() => toggleJob(job.id)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">
                        {expandedJobs.has(job.id) ? "▼" : "▶"}
                      </span>
                      <div>
                        <CardTitle className="text-base">
                          Analysis Job - {formatDate(job.createdAt)}
                        </CardTitle>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                          {job.totalDocuments} document
                          {job.totalDocuments !== 1 ? "s" : ""} •{" "}
                          {job.completedDocuments} completed •{" "}
                          {job.failedDocuments} failed
                        </p>
                      </div>
                    </div>
                    <Badge variant={getStatusColor(job.status) as any}>
                      {job.status}
                    </Badge>
                  </div>
                </CardHeader>

                {expandedJobs.has(job.id) && (
                  <CardContent>
                    <div className="space-y-3">
                      {job.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="border border-gray-200 dark:border-gray-700 rounded-lg p-3"
                        >
                          <div
                            className="flex items-start justify-between cursor-pointer"
                            onClick={() => toggleDocument(doc.id)}
                          >
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm">
                                  {expandedDocuments.has(doc.id) ? "▼" : "▶"}
                                </span>
                                <span className="font-medium text-sm">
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
                                  {getDocumentTypeLabel(
                                    doc.documentType as any,
                                  )}
                                </Badge>
                                {doc.status === "PROCESSING" &&
                                  doc.progress !== undefined &&
                                  doc.progress > 0 && (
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
                              <p className="text-xs text-gray-500 dark:text-gray-400 ml-5">
                                {doc.url}
                              </p>
                              {doc.error && (
                                <p className="text-xs text-red-600 dark:text-red-400 mt-1 ml-5">
                                  Error: {doc.error}
                                </p>
                              )}
                              {doc.status === "PROCESSING" &&
                                doc.progress !== undefined &&
                                doc.progress > 0 && (
                                  <div className="mt-2 ml-5 w-full max-w-xs">
                                    <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 overflow-hidden">
                                      <div
                                        className="bg-blue-600 dark:bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                                        style={{ width: `${doc.progress}%` }}
                                      />
                                    </div>
                                  </div>
                                )}
                            </div>
                          </div>

                          {expandedDocuments.has(doc.id) &&
                            doc.status === "COMPLETED" &&
                            doc.analysisResult && (
                              <div className="mt-4">
                                <AnalysisResults
                                  analyses={
                                    doc.analysisResult.analysis.analyses
                                  }
                                  overallSummary={
                                    doc.analysisResult.analysis.overallSummary
                                  }
                                  url={doc.url}
                                  documentType={doc.documentType}
                                  documentTitle={doc.title}
                                />
                              </div>
                            )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
