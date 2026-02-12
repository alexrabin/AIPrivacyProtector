"use client";

import { useEffect, useRef } from "react";

/**
 * Component that initializes the analysis queue on mount
 * This ensures the queue worker is running and orphaned jobs are recovered
 */
export function QueueInitializer() {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) {
      return;
    }

    initialized.current = true;

    // Initialize the queue
    fetch("/api/queue/init")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          console.log("Queue initialized");
        } else {
          console.error("Failed to initialize queue:", data.error);
        }
      })
      .catch((error) => {
        console.error("Failed to initialize queue:", error);
      });
  }, []);

  return null; // This component doesn't render anything
}
