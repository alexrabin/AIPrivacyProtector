/**
 * Split large text content into manageable sections for analysis
 */

export interface ContentSection {
  id: number;
  content: string;
  wordCount: number;
  startPosition: number;
  endPosition: number;
}

export interface SectionSplitResult {
  sections: ContentSection[];
  totalWordCount: number;
  totalSections: number;
}

const MAX_SECTION_WORDS = 2000; // Max words per section for LLM processing
const MIN_SECTION_WORDS = 500; // Minimum words to create a new section
const OVERLAP_WORDS = 100; // Overlap between sections for context

/**
 * Split content into sections based on word count and natural boundaries
 */
export function splitContentIntoSections(content: string): SectionSplitResult {
  const words = content.split(/\s+/);
  const totalWordCount = words.length;

  // If content is small enough, return as single section
  if (totalWordCount <= MAX_SECTION_WORDS) {
    return {
      sections: [
        {
          id: 1,
          content: content.trim(),
          wordCount: totalWordCount,
          startPosition: 0,
          endPosition: content.length,
        },
      ],
      totalWordCount,
      totalSections: 1,
    };
  }

  const sections: ContentSection[] = [];
  let currentPosition = 0;
  let sectionId = 1;

  while (currentPosition < words.length) {
    // Calculate the end position for this section
    let endPosition = Math.min(
      currentPosition + MAX_SECTION_WORDS,
      words.length,
    );

    // Try to find a natural break point (paragraph, sentence) near the end
    if (endPosition < words.length) {
      endPosition = findNaturalBreakpoint(words, currentPosition, endPosition);
    }

    // Extract section content
    const sectionWords = words.slice(currentPosition, endPosition);
    const sectionContent = sectionWords.join(" ");

    sections.push({
      id: sectionId++,
      content: sectionContent.trim(),
      wordCount: sectionWords.length,
      startPosition: currentPosition,
      endPosition,
    });

    // Move to next section with overlap for context continuity
    currentPosition = endPosition - OVERLAP_WORDS;

    // Ensure we don't get stuck in an infinite loop
    if (currentPosition >= words.length - MIN_SECTION_WORDS) {
      break;
    }
  }

  // If there are remaining words that form a small section, merge with last
  if (
    currentPosition < words.length &&
    words.length - currentPosition < MIN_SECTION_WORDS &&
    sections.length > 0
  ) {
    const lastSection = sections[sections.length - 1];
    const remainingWords = words.slice(currentPosition);
    lastSection.content += " " + remainingWords.join(" ");
    lastSection.wordCount += remainingWords.length;
    lastSection.endPosition = words.length;
  }

  return {
    sections,
    totalWordCount,
    totalSections: sections.length,
  };
}

/**
 * Find a natural breakpoint (sentence or paragraph end) near the target position
 */
function findNaturalBreakpoint(
  words: string[],
  start: number,
  target: number,
): number {
  // Look back from target position for sentence/paragraph endings
  const lookbackRange = 50; // Look back up to 50 words
  const searchStart = Math.max(start, target - lookbackRange);

  for (let i = target; i >= searchStart; i--) {
    const word = words[i];

    // Check for sentence endings
    if (
      word.endsWith(".") ||
      word.endsWith("!") ||
      word.endsWith("?") ||
      word.endsWith(".")
    ) {
      return i + 1;
    }

    // Check for paragraph indicators (common in scraped text)
    if (word === "" || word.trim().length === 0) {
      return i;
    }
  }

  // If no natural break found, return original target
  return target;
}

/**
 * Calculate estimated processing time for sections
 */
export function estimateProcessingTime(sectionCount: number): number {
  // Estimate ~10-20 seconds per section depending on model and content
  const secondsPerSection = 15;
  return sectionCount * secondsPerSection;
}

/**
 * Get a progress-friendly section label
 */
export function getSectionLabel(
  sectionId: number,
  totalSections: number,
): string {
  return `Section ${sectionId} of ${totalSections}`;
}
