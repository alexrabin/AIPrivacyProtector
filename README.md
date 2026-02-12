# AI Privacy Protector 🛡️

An intelligent privacy policy analyzer that uses local AI (Ollama) to analyze privacy policies and terms of service against your personal privacy concerns.

## Features

- 🎯 **Personalized Privacy Concerns** - Configure which privacy aspects matter most to you
- 🤖 **AI-Powered Analysis** - Uses Ollama with local LLMs (Llama 3.2, Mistral, etc.)
- � **Model Selection** - Choose between models or download new ones directly in the app
- �🔒 **Privacy-First** - All analysis runs locally, no data sent to external APIs
- 📊 **Detailed Reports** - Get severity ratings, summaries, and relevant policy excerpts
- 📦 **Batch Analysis** - Analyze multiple URLs simultaneously in one job
- 🔄 **Background Queue System** - Sequential processing with automatic job recovery
- 📈 **Real-Time Progress Tracking** - Live updates with percentage progress for each document
- 📜 **Analysis History** - View all past jobs and re-examine previous results
- 🔍 **Smart Document Detection** - Automatic identification of privacy policies vs terms & conditions
- ⚙️ **Intelligent Content Splitting** - Handle large documents with smart chunking (2000 words per section)
- 🔁 **Automatic Retry** - Failed analyses are retried automatically
- 🐳 **Docker Ready** - Easy deployment with Docker Compose
- ⚡ **Modern Stack** - Next.js 16, React 19, TypeScript, Tailwind CSS v4, Prisma ORM, SQLite

## Prerequisites

- **Docker** and **Docker Compose** (recommended)
- Or **Bun** (v1.0+) for local development
- **Ollama** running locally or in Docker

## Quick Start with Docker

The easiest way to run the application is with Docker Compose:

```bash
# Clone the repository
git clone https://github.com/alexrabin/AIPrivacyProtector.git
cd AIPrivacyProtector

# Start all services (Next.js app + Ollama)
docker-compose up --build

# In another terminal, download the AI model
docker exec ollama ollama pull llama3.2
```

The application will be available at **http://localhost:3000**

## Local Development Setup

If you prefer to run without Docker:

### 1. Install Dependencies

```bash
bun install
```

### 2. Setup Database

```bash
# Copy environment template
cp .env.example .env

# Run database migrations
bunx prisma migrate dev

# (Optional) Open Prisma Studio to view database
bunx prisma studio
```

### 3. Install and Run Ollama

Install Ollama from [ollama.ai](https://ollama.ai) or run it in Docker:

```bash
# Run Ollama in Docker
docker run -d -p 11434:11434 --name ollama ollama/ollama

# Pull a model
docker exec ollama ollama pull llama3.2
```

Or if installed locally:

```bash
ollama pull llama3.2
ollama serve
```

### 4. Start Development Server

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser.

## Usage Guide

### 1. Onboarding - Configure Your Privacy Concerns

On first visit, you'll be prompted to select your privacy concerns:

- **Data Collection** - What personal information is collected
- **Third-Party Sharing** - How data is shared with other companies
- **Data Retention** - How long your data is kept
- **User Rights** - Your rights to access, modify, or delete data
- **Security Practices** - How data is protected
- **Tracking & Cookies** - Use of cookies and tracking technologies
- **Children's Privacy** - Protections for users under 13/16
- **Location Data** - Collection and use of location information
- **International Transfers** - Cross-border data transfers

Select the concerns that matter to you and click "Continue to Analysis".

### 2. Analyze Privacy Policies & Terms

#### Single or Batch Analysis

Enter one or more URLs (privacy policies, terms of service, etc.) and click "Analyze".

**Examples:**

- `https://policies.google.com/privacy`
- `https://www.apple.com/legal/privacy/`
- `https://www.facebook.com/policy.php`

**What happens:**

1. **Automatic Detection** - Documents are automatically identified as Privacy Policy or Terms & Conditions
2. **Content Fetching** - Raw text is extracted from each URL
3. **Smart Splitting** - Large documents are split into manageable sections (2000 words with 100-word overlap)
4. **Queue Processing** - Documents are added to a background job queue
5. **AI Analysis** - Each document is analyzed against your selected concerns
6. **Real-Time Updates** - Progress is tracked and displayed live

**Multiple URLs:** Click "+ Add Another URL" to analyze multiple documents in a single job. All documents are processed sequentially and tracked together.

### 3. Monitor Progress

While analysis is running:

- **Job Overview** - See total documents, completed count, and overall progress
- **Per-Document Status** - Each document shows:
  - Progress percentage (0-100%)
  - Status badge (Pending, Processing, Completed, Failed)
  - Document type badge (Privacy Policy, Terms & Conditions)
  - Real-time updates every 2 seconds

### 4. Review Results

For each analyzed document and concern, you'll see:

- ✅/❌ Whether the concern was found in the document
- 🔴/🟡/🟢 Severity level (high/medium/low)
- 📝 AI-generated summary of the concern
- 💬 Relevant excerpts from the document
- 🎯 Confidence score for the analysis
- 📄 Document type and title

### 5. View History

Click "History" in the navigation to:

- View all past analysis jobs
- See job completion dates and status
- Expand jobs to view individual documents
- Review full analysis results from previous runs
- Track failed vs successful analyses

### 6. Manage AI Models (Optional)

Click "⚙️ Settings" to access model management:

- **View installed models** - See all available Ollama models with sizes
- **Switch models** - Select which model to use for analysis (llama3.2, mistral, phi3, etc.)
- **Download new models** - Add models with real-time progress tracking
- **Delete models** - Remove unused models to free up space

Popular model choices:

- **llama3.2** (recommended) - Best balance of speed and quality
- **llama3.2:1b** - Fastest, smallest memory footprint
- **mistral** - Alternative with different analytical strengths
- **phi3** - Lightweight and efficient

Your selected model will be used for all future analyses.

## Architecture

```
┌─────────────────────────────────────────┐
│           Next.js App (Port 3000)       │
│  ┌──────────────────────────────────┐   │
│  │  Pages: Analyze, History,        │   │
│  │  Onboarding, Settings            │   │
│  └──────────────────────────────────┘   │
│  ┌──────────────────────────────────┐   │
│  │  Background Queue System         │   │
│  │  - Sequential processing         │   │
│  │  - Automatic recovery            │   │
│  │  - Progress tracking             │   │
│  └──────────────────────────────────┘   │
└────────┬────────────────────┬───────────┘
         │                    │
         ↓                    ↓
┌─────────────────┐  ┌────────────────────┐
│ SQLite Database │  │  Ollama Service    │
│  (Prisma ORM)   │  │  (Port 11434)      │
│                 │  │                    │
│ • UserChoice    │  │ • Llama 3.2        │
│ • Settings      │  │ • Mistral          │
│ • Document      │  │ • Phi3, etc.       │
│ • AnalysisJob   │  │                    │
└─────────────────┘  └────────────────────┘
```

### Processing Flow

1. **User submits URLs** → Documents created with PENDING status
2. **Job created** → All documents linked to single AnalysisJob
3. **Queue enqueues job** → Documents added to processing queue
4. **Sequential processing** → Each document processed one at a time
5. **Content fetching** → Raw HTML/text extracted from URL
6. **Document type detection** → Automatically classified
7. **Content splitting** → Large docs split into 2000-word sections
8. **AI analysis** → Each section analyzed by Ollama
9. **Progress updates** → Real-time status via polling
10. **Results stored** → Analysis saved to database
11. **Job completion** → Status updated to COMPLETED/PARTIAL/FAILED

### Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4
- **Database**: SQLite with Prisma ORM (4 models: UserChoice, Settings, Document, AnalysisJob)
- **AI/LLM**: Ollama (local) with model selection
- **Queue System**: In-memory job queue with sequential processing
- **Runtime**: Bun
- **Deployment**: Docker + Docker Compose

## Environment Variables

Create a `.env` file based on `.env.example`:

```bash
# Database
DATABASE_URL="file:./dev.db"

# Ollama Configuration
OLLAMA_BASE_URL="http://localhost:11434"  # or "http://ollama:11434" in Docker
OLLAMA_MODEL="llama3.2"                    # or "mistral", "llama2", etc.

# Next.js
NODE_ENV="development"
```

## Available Models

You can use any Ollama model. Popular choices:

- **llama3.2** (recommended) - Fast and accurate
- **mistral** - Good balance of speed and quality
- **llama2** - Reliable alternative

Change the model by updating `OLLAMA_MODEL` in `.env` and pulling it:

```bash
docker exec ollama ollama pull mistral
```

## Troubleshooting

### Ollama Connection Issues

If you see "AI service is not available":

1. **Check Ollama is running**:

   ```bash
   docker ps | grep ollama
   # or
   curl http://localhost:11434/api/tags
   ```

2. **Verify model is downloaded**:

   ```bash
   docker exec ollama ollama list
   ```

3. **Check container networking** (Docker):
   ```bash
   docker-compose logs ollama
   ```

### Database Issues

If you encounter database errors:

```bash
# Reset database
rm -f dev.db dev.db-journal
bunx prisma migrate reset

# Or just apply migrations
bunx prisma migrate deploy
```

### Port Conflicts

If port 3000 or 11434 is already in use, modify `docker-compose.yml`:

```yaml
services:
  app:
    ports:
      - "3001:3000" # Use port 3001 instead
```

## Development

```bash
# Run development server
bun dev

# Run type checking
bun run build

# View database
bunx prisma studio

# Create new migration
bunx prisma migrate dev --name your_migration_name

# Format code
bun run format  # (if you add a format script)
```

## Project Structure

```
aitncprotector/
├── src/
│   ├── app/
│   │   ├── actions/          # Server actions (settings, user-choices)
│   │   ├── api/              # API routes
│   │   │   ├── analyze/      # Submit analysis jobs
│   │   │   ├── analysis-jobs/ # Job status & polling
│   │   │   ├── models/       # Ollama model management
│   │   │   └── queue/init/   # Queue initialization
│   │   ├── analyze/          # Batch analysis page
│   │   ├── history/          # Analysis history page
│   │   ├── onboarding/       # Onboarding flow
│   │   ├── settings/         # Model selection & settings
│   │   └── page.tsx          # Home (routing logic)
│   ├── components/
│   │   ├── ui/               # Reusable UI components
│   │   ├── AnalysisResults.tsx  # Display analysis results
│   │   ├── CategoryCard.tsx     # Privacy concern cards
│   │   ├── ModelSelector.tsx    # AI model selection
│   │   └── QueueInitializer.tsx # Queue startup & recovery
│   ├── lib/
│   │   ├── ai/               # Ollama integration & policy analyzer
│   │   ├── constants/        # Privacy categories
│   │   ├── fetchers/         # URL content fetching
│   │   ├── queue/            # Job queue & worker system
│   │   │   ├── analysis-queue.ts     # Queue management
│   │   │   ├── queue-init.ts         # Queue initialization
│   │   │   └── workers/
│   │   │       └── analysis-worker.ts # Document processing
│   │   ├── utils/
│   │   │   ├── content-splitter.ts      # Smart doc chunking
│   │   │   └── document-type-detector.ts # Type detection
│   │   └── prisma.ts         # Prisma client
│   └── generated/            # Generated Prisma types
├── prisma/
│   ├── schema.prisma         # Database schema (4 models)
│   └── migrations/           # Database migrations
├── docker-compose.yml        # Docker services
├── Dockerfile                # App container
└── README.md                 # This file
```

## License

MIT

## Contributing

Contributions welcome! Please open an issue or PR.

## Support

For issues or questions, please open a GitHub issue.
