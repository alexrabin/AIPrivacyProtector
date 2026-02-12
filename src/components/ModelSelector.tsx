"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Loading, Spinner } from "@/components/ui/Spinner";

interface OllamaModel {
  name: string;
  size: number;
  modified_at: string;
  digest: string;
}

interface ModelSelectorProps {
  selectedModel: string;
  onModelSelect: (modelName: string) => void;
}

export const ModelSelector: React.FC<ModelSelectorProps> = ({
  selectedModel,
  onModelSelect,
}) => {
  const [models, setModels] = useState<OllamaModel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<{
    [key: string]: string;
  }>({});
  const [newModelName, setNewModelName] = useState("");

  useEffect(() => {
    loadModels();
  }, []);

  const loadModels = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/models");
      const data = await response.json();

      if (data.success) {
        setModels(data.models);
      } else {
        setError(data.error || "Failed to load models");
      }
    } catch (err) {
      setError("Failed to connect to Ollama service");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadModel = async (modelName: string) => {
    setIsDownloading(true);
    setError(null);
    setDownloadProgress({ [modelName]: "Starting download..." });

    try {
      const response = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelName }),
      });

      if (!response.body) {
        throw new Error("No response body");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = JSON.parse(line.slice(6));

            if (data.status === "success") {
              setDownloadProgress({ [modelName]: "Download complete!" });
              setTimeout(() => {
                setDownloadProgress({});
                loadModels();
              }, 2000);
            } else if (data.status === "error") {
              setError(data.error || "Download failed");
              setDownloadProgress({});
            } else if (data.total && data.completed) {
              const percent = ((data.completed / data.total) * 100).toFixed(1);
              setDownloadProgress({
                [modelName]: `${data.status}: ${percent}%`,
              });
            } else {
              setDownloadProgress({
                [modelName]: data.status || "Downloading...",
              });
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
      setDownloadProgress({});
    } finally {
      setIsDownloading(false);
      setNewModelName("");
    }
  };

  const handleDeleteModel = async (modelName: string) => {
    if (
      !confirm(
        `Are you sure you want to delete the model "${modelName}"? This cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      const response = await fetch(
        `/api/models?model=${encodeURIComponent(modelName)}`,
        {
          method: "DELETE",
        },
      );
      const data = await response.json();

      if (data.success) {
        loadModels();
      } else {
        setError(data.error || "Failed to delete model");
      }
    } catch (err) {
      setError("Failed to delete model");
    }
  };

  const formatSize = (bytes: number): string => {
    const gb = bytes / (1024 * 1024 * 1024);
    return `${gb.toFixed(2)} GB`;
  };

  const popularModels = [
    { name: "llama3.2", description: "Fast and accurate (Recommended)" },
    { name: "llama3.2:1b", description: "Smallest, fastest" },
    { name: "llama3.1", description: "Previous generation" },
    { name: "mistral", description: "Good balance" },
    { name: "phi3", description: "Lightweight alternative" },
  ];

  if (isLoading) {
    return <Loading message="Loading available models..." />;
  }

  return (
    <div className="space-y-6">
      {/* Error Display */}
      {error && (
        <Card className="border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20">
          <CardContent className="pt-4">
            <p className="text-red-800 dark:text-red-400 text-sm">{error}</p>
          </CardContent>
        </Card>
      )}

      {/* Current Models */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle>Installed Models</CardTitle>
            <Button variant="ghost" size="sm" onClick={loadModels}>
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {models.length === 0 ? (
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 text-center py-4">
              No models installed. Download one below to get started.
            </p>
          ) : (
            <div className="space-y-3">
              {models.map((model) => (
                <div
                  key={model.name}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border gap-3 ${
                    selectedModel === model.name
                      ? "border-blue-500 bg-blue-50 dark:bg-blue-950/20"
                      : "border-gray-200 dark:border-gray-700"
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100 truncate">
                        {model.name}
                      </span>
                      {selectedModel === model.name && (
                        <Badge variant="info" size="sm">
                          Active
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
                      Size: {formatSize(model.size)} • Updated:{" "}
                      {new Date(model.modified_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {selectedModel !== model.name && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onModelSelect(model.name)}
                        className="flex-1 sm:flex-initial"
                      >
                        Select
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDeleteModel(model.name)}
                      disabled={selectedModel === model.name}
                      className="flex-1 sm:flex-initial"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Download New Model */}
      <Card>
        <CardHeader>
          <CardTitle>Download New Model</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Popular Models */}
          <div className="mb-4">
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mb-3">
              Popular models:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {popularModels.map((model) => (
                <button
                  key={model.name}
                  onClick={() => setNewModelName(model.name)}
                  className="text-left p-2 sm:p-3 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors"
                  disabled={isDownloading}
                >
                  <div className="text-sm sm:text-base font-medium text-gray-900 dark:text-gray-100">
                    {model.name}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    {model.description}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Model Name */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newModelName}
              onChange={(e) => setNewModelName(e.target.value)}
              placeholder="Enter model name (e.g., llama3.2, mistral)"
              className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
              disabled={isDownloading}
            />
            <Button
              onClick={() => handleDownloadModel(newModelName)}
              disabled={!newModelName.trim() || isDownloading}
              className="w-full sm:w-auto"
            >
              {isDownloading ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  Downloading
                </>
              ) : (
                "Download"
              )}
            </Button>
          </div>

          {/* Download Progress */}
          {Object.entries(downloadProgress).map(([modelName, progress]) => (
            <div
              key={modelName}
              className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg"
            >
              <div className="flex items-center gap-2">
                <Spinner size="sm" />
                <div className="flex-1">
                  <p className="font-medium text-gray-900 dark:text-gray-100 text-sm">
                    {modelName}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {progress}
                  </p>
                </div>
              </div>
            </div>
          ))}

          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Browse all models at{" "}
            <a
              href="https://ollama.com/library"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 dark:text-blue-400 hover:underline"
            >
              ollama.com/library
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
