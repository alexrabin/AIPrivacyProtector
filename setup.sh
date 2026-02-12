#!/bin/bash

# AI Privacy Protector Setup Script

echo "🛡️  AI Privacy Protector - Setup Script"
echo "========================================"
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    echo "   Visit: https://docs.docker.com/get-docker/"
    exit 1
fi

# Check if Docker Compose is available
if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

echo "✅ Docker is installed"
echo ""

# Copy .env.example to .env if it doesn't exist
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo "✅ .env file created"
else
    echo "✅ .env file already exists"
fi

echo ""
echo "🐳 Starting Docker containers..."
echo "   This may take a few minutes on first run..."
echo ""

# Start Docker Compose
docker-compose up -d --build

echo ""
echo "⏳ Waiting for Ollama to start..."
sleep 5

# Pull the Llama model
echo ""
echo "📥 Downloading AI model (llama3.2)..."
echo "   This may take several minutes depending on your connection..."
echo ""

docker exec ollama ollama pull llama3.2

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Setup complete!"
    echo ""
    echo "🚀 Your application is running at: http://localhost:3000"
    echo ""
    echo "📋 Useful commands:"
    echo "   - View logs:        docker-compose logs -f"
    echo "   - Stop app:         docker-compose stop"
    echo "   - Start app:        docker-compose start"
    echo "   - Restart:          docker-compose restart"
    echo "   - Stop & remove:    docker-compose down"
    echo "   - View database:    bunx prisma studio"
    echo ""
else
    echo ""
    echo "⚠️  Model download failed. You can try again with:"
    echo "   docker exec ollama ollama pull llama3.2"
    echo ""
    echo "The application is still available at: http://localhost:3000"
    echo ""
fi
