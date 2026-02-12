"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ModelSelector } from "@/components/ModelSelector";
import { getSettings, updateModelSelection } from "@/app/actions/settings";

export default function SettingsPage() {
  const router = useRouter();
  const [selectedModel, setSelectedModel] = useState<string>("llama3.2");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const settings = await getSettings();
      setSelectedModel(settings.modelName);
    } catch (error) {
      console.error("Error loading settings:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleModelSelect = async (modelName: string) => {
    setIsSaving(true);
    setSaveMessage(null);

    try {
      const result = await updateModelSelection(modelName);

      if (result.success) {
        setSelectedModel(modelName);
        setSaveMessage({
          type: "success",
          text: `Model changed to ${modelName}`,
        });
        setTimeout(() => setSaveMessage(null), 3000);
      } else {
        setSaveMessage({
          type: "error",
          text: result.error || "Failed to update model",
        });
      }
    } catch (error) {
      setSaveMessage({
        type: "error",
        text: "An unexpected error occurred",
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 py-8 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="text-center py-12">
            <p className="text-gray-600 dark:text-gray-400">
              Loading settings...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-linear-to-b from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 py-4 sm:py-8 px-4">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              Settings ⚙️
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400">
              Manage AI models and application preferences
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push("/analyze")}
          >
            ← Back to Analysis
          </Button>
        </div>

        {/* Save Message */}
        {saveMessage && (
          <Card
            className={`mb-6 ${
              saveMessage.type === "success"
                ? "border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-950/20"
                : "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/20"
            }`}
          >
            <CardContent className="pt-4">
              <p
                className={`text-sm ${
                  saveMessage.type === "success"
                    ? "text-green-800 dark:text-green-400"
                    : "text-red-800 dark:text-red-400"
                }`}
              >
                {saveMessage.text}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Current Model Info */}
        <Card className="mb-6 bg-linear-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-200 dark:border-blue-800">
          <CardHeader>
            <CardTitle>Current AI Model</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                  {selectedModel}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  This model is currently being used for policy analysis
                </p>
              </div>
              {isSaving && (
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Saving...
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Model Management */}
        <ModelSelector
          selectedModel={selectedModel}
          onModelSelect={handleModelSelect}
        />

        {/* Additional Info */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>About AI Models</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">
                Model Selection Tips:
              </h4>
              <ul className="text-sm text-gray-600 dark:text-gray-400 space-y-1 list-disc list-inside">
                <li>
                  <strong>llama3.2</strong> - Best overall balance (recommended)
                </li>
                <li>
                  <strong>llama3.2:1b</strong> - Fastest, uses less memory
                </li>
                <li>
                  <strong>mistral</strong> - Good alternative with different
                  strengths
                </li>
                <li>
                  <strong>phi3</strong> - Compact and efficient
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-1">
                Performance Notes:
              </h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Larger models provide more detailed analysis but take longer to
                process. First analysis with a new model may be slower as it
                loads into memory.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
