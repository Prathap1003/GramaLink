# GramaLink 🌾
### A Voice-First Rural Commerce and Local Transportation Platform

GramaLink is a voice-first rural commerce platform designed to connect buyers, local sellers, and delivery drivers through a single web application.

It aims to make local shopping and transportation more accessible to rural communities by allowing users to interact using Telugu or English voice commands instead of depending entirely on typing.

GramaLink brings together local product discovery, shopping assistance, independent parcel transportation, and voluntary route-based driver matching.

---

## 📌 Table of Contents

1. [Project Overview](#-project-overview)
2. [Problem Statement](#-problem-statement)
3. [Our Solution](#-our-solution)
4. [Core Systems](#-core-systems)
5. [Key Features](#-key-features)
6. [How GramaLink Works](#-how-gramalink-works)
7. [Technology Stack](#-technology-stack)
8. [System Architecture](#-system-architecture)
9. [Project Structure](#-project-structure)
10. [Prerequisites](#-prerequisites)
11. [Environment Configuration](#-environment-configuration)
12. [Run with Docker Compose](#-run-with-docker-compose-recommended)
13. [Useful Docker Commands](#-useful-docker-commands)
14. [Database Management](#-database-management)
15. [Run Without Docker](#-run-without-docker-development)
16. [Voice and AI Integration](#-voice-and-ai-integration)
17. [Current Implementation Notes](#-current-implementation-notes)
18. [Security and Privacy](#-security-and-privacy)
19. [Future Enhancements](#-future-enhancements)
20. [Troubleshooting](#-troubleshooting)
21. [Contributing](#-contributing)
22. [License](#-license)

---

## 🌍 Project Overview

In many rural communities, accessing nearby products, finding local sellers, and arranging transportation can be difficult.

People may face challenges such as:

- Difficulty using text-heavy applications.
- Limited access to organized local marketplaces.
- Difficulty discovering nearby sellers.
- Limited coordination between buyers, sellers, and local drivers.
- Language barriers when using digital platforms.
- Lack of convenient options for transporting independent parcels.

GramaLink aims to address these challenges through a unified, voice-first platform.

**Our vision:** Make local commerce and transportation simpler, more accessible, and more connected for rural communities.

---

## ⚠️ Problem Statement

Traditional online marketplaces are primarily designed around typing, searching, and navigating multiple screens.

However, rural users may prefer speaking in their native language, especially when they are unfamiliar with complex digital interfaces.

Additionally, local sellers and independent drivers often operate separately, making it difficult to coordinate product orders and transportation.

GramaLink brings these activities together in one platform.

---

## 💡 Our Solution

GramaLink provides a unified ecosystem connecting three major participants:

- **Buyers:** Discover and request products from nearby sellers.
- **Sellers:** List products and manage incoming orders.
- **Drivers:** Discover transportation requests and choose deliveries that match their routes.

The platform uses voice interaction, location-based discovery, and AI-assisted intent interpretation to simplify these workflows.

---

## 🧩 Core Systems

### 1. Buyer System

The Buyer System helps users discover and request locally available products.

Features include:

- Browse and search products.
- Search using text or voice.
- Discover products based on saved location.
- View seller information.
- Place product orders.
- Access shopping assistance.

### 2. Seller System

The Seller System allows local sellers to participate in the digital marketplace.

Features include:

- Create product listings.
- Update product prices and stock.
- Pause or resume product availability.
- View incoming orders.
- Accept or reject orders.
- Update order preparation status.

### 3. Driver System

The Driver System connects transportation requests with local drivers.

Features include:

- Set voluntary travel routes.
- Discover compatible transportation requests.
- View marketplace delivery requests.
- View shopping assistance and parcel requests.
- Accept suitable requests.
- Skip requests that do not match their routes.
- Update delivery or trip status.

### 4. Independent Parcel Transportation

GramaLink also supports parcel transportation independently of marketplace purchases.

Users can create parcel requests containing:

- Pickup location.
- Destination location.
- Receiver details.
- Parcel size and weight.
- Handling instructions.

Drivers can discover and fulfil eligible parcel requests.

### 5. Shopping Assistance System

The Shopping Assistance System helps users prepare shopping lists and organize fulfilment.

Features include:

- Create shopping lists.
- Upload supported TXT, CSV, PDF, and image files.
- Extract shopping information using OCR and AI-assisted processing.
- Edit extracted items.
- Handle unavailable products and substitutions.
- Review budget differences and approval requirements.

### 6. Voice Assistant

Voice interaction is a central part of GramaLink.

The assistant supports:

- Telugu voice recognition (`te-IN`).
- English voice recognition (`en-IN`).
- Text-to-speech responses.
- Natural-language command interpretation.
- Voice-based navigation and form interaction.
- Typed input as a fallback.
- Local command interpretation when AI services are unavailable.

### 7. Activity and Profile Systems

The Activity section provides an overview of relevant user activities.

The Profile section supports user information, saved addresses, and location preferences.

---

## 🔄 How GramaLink Works

### Buyer Workflow

1. Open GramaLink.
2. Select the Buyer experience.
3. Use voice or text to search for a product.
4. Discover matching products and sellers.
5. Review product information.
6. Place an order.

### Seller Workflow

1. Access the Seller experience.
2. Create product listings.
3. Maintain product prices and stock.
4. Receive buyer orders.
5. Accept or reject incoming orders.
6. Update order preparation status.

### Driver Workflow

1. Access the Driver experience.
2. Set a preferred travel route.
3. Discover compatible requests.
4. Review available delivery or parcel details.
5. Accept a suitable request or skip it.
6. Update the trip or delivery status.

### Independent Parcel Workflow

1. Create a parcel transportation request.
2. Enter pickup and destination details.
3. Provide parcel and receiver information.
4. Make the request available to the driver system.
5. A compatible driver can accept the request.

---

## 🛠 Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 |
| Frontend Build Tool | Vite 8 |
| Backend | Node.js |
| Backend Framework | Express 5 |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Voice Recognition | Web Speech API |
| Speech Output | Speech Synthesis API |
| AI Integration | Google Gemini API |
| OCR | Tesseract.js and AI-assisted processing |
| Containerization | Docker |
| Container Orchestration | Docker Compose |
| Version Control | Git and GitHub |

---

## 🏗 System Architecture

```text
                 GRAMALINK
                     |
        +------------+------------+
        |            |            |
      BUYER        SELLER       DRIVER
        |            |            |
        +------------+------------+
                     |
             React 19 + Vite
                     |
             Voice Assistant
           Telugu / English
                     |
              Express 5 API
                     |
              Prisma ORM
                     |
                PostgreSQL
```

Additional services:

- Google Gemini for AI-assisted intent interpretation.
- Web Speech API for browser-based speech recognition.
- Speech Synthesis API for spoken responses.
- Tesseract.js for OCR fallback.
- Docker Compose for application and database orchestration.

---

## 📁 Project Structure

The repository is organized into frontend and backend workspaces.

```text
GramaLink/
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.js
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── store/
│   │   └── server.js
│   │
│   ├── scripts/
│   ├── package.json
│   └── package-lock.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── App.jsx
│   │
│   ├── package.json
│   └── package-lock.json
│
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env.example
├── .gitignore
├── firebase-applet-config.json
├── package.json
└── README.md
```

The exact repository structure may evolve as development continues.

---

## 💻 Prerequisites

To run GramaLink using Docker Compose, install:

1. Git
2. Docker Desktop
3. Docker Compose (included with modern Docker Desktop installations)

For Windows users:

- Windows 10/11.
- WSL 2 enabled.
- Docker Desktop running with the WSL 2 backend.

Verify your installations:

```bash
git --version
docker --version
docker compose version
```

---

## ⚙ Environment Configuration

The project uses environment variables for database credentials, application configuration, and optional AI integration.

### Step 1: Clone the repository

```bash
git clone https://github.com/Prathap1003/GramaLink.git
```

### Step 2: Enter the project directory

```bash
cd GramaLink
```

### Step 3: Create the environment file

Windows Command Prompt:

```cmd
copy .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Linux/macOS:

```bash
cp .env.example .env
```

### Step 4: Configure environment variables

Open `.env` and configure the PostgreSQL credentials.

Example:

```env
POSTGRES_USER=gramalink_user
POSTGRES_PASSWORD=replace_with_your_own_password
POSTGRES_DB=gramalink_db
```

Use a strong password of your choice.

**Important:**

- Do not commit `.env` to GitHub.
- Keep `.env.example` as a safe template.
- Never publish database passwords or private API keys.
- The application should be able to start without a Gemini API key, using its available fallback functionality.

---

## 🐳 Run with Docker Compose (Recommended)

Docker Compose starts the GramaLink application and PostgreSQL database together.

### Step 1: Make sure Docker Desktop is running

Open Docker Desktop and wait until its engine is ready.

### Step 2: Build and start the application

From the project root:

```bash
docker compose up --build -d
```

This command:

- Builds the GramaLink application image.
- Starts the PostgreSQL container.
- Waits for PostgreSQL health checks.
- Starts the application.
- Applies pending Prisma migrations.
- Exposes the application on port 3000.

### Step 3: Check container status

```bash
docker compose ps
```

Both application and database services should become healthy.

### Step 4: Open GramaLink

Visit:

```text
http://localhost:3000
```

### Step 5: Verify the backend health endpoint

Open:

```text
http://localhost:3000/api/health
```

A successful PostgreSQL-connected response should indicate:

```json
{
  "status": "ok",
  "database": {
    "connected": true,
    "mode": "postgresql",
    "configured": true,
    "error": null
  }
}
```

Additional response fields may be present.

---

## 🐳 Useful Docker Commands

Run these commands from the project root.

### Start containers

```bash
docker compose up -d
```

### Build and start

```bash
docker compose up --build -d
```

### View running containers

```bash
docker compose ps
```

### View application logs

```bash
docker compose logs --tail=100 app
```

### View database logs

```bash
docker compose logs --tail=100 postgres
```

### Follow application logs continuously

```bash
docker compose logs -f app
```

### Restart the application

```bash
docker compose restart app
```

### Restart all services

```bash
docker compose restart
```

### Stop containers without deleting database data

```bash
docker compose down
```

### Stop and rebuild the application

```bash
docker compose up --build -d
```

### Remove unused Docker resources

Use Docker cleanup commands carefully. Do not remove volumes containing project data.

**Database safety warning:** Avoid `docker compose down -v` unless you intentionally want to delete the PostgreSQL data volume.

---

## 🗄 Database Management

GramaLink uses PostgreSQL with Prisma ORM.

### Prisma schema

The database schema is maintained at:

```text
backend/prisma/schema.prisma
```

### Apply pending migrations

The Docker application startup runs the Prisma migration deployment process.

To run it manually:

```bash
docker compose exec app npm run prisma:deploy
```

### Seed initial database data

If the project provides the configured Prisma seed script, run:

```bash
docker compose exec app npm run prisma:seed
```

Seeding is useful for development and demonstration data.

Check the database and application logs after seeding.

**Note:** A fresh database may not contain marketplace products or demo participant data until the seed script is executed. Do not assume that the marketplace starts with populated products.

### Important database behavior

PostgreSQL stores the relational data defined in the Prisma schema.

Some current workflows also use in-memory application storage. These include parts of Shopping Assistance and independent Parcel Transportation. Such in-memory records are temporary and may disappear when the backend restarts.

---

## 🧑‍💻 Run Without Docker (Development)

For developers who prefer running frontend and backend separately.

### Requirements

- Node.js 24 or a compatible version.
- npm.
- PostgreSQL.

### Step 1: Clone the repository

```bash
git clone https://github.com/Prathap1003/GramaLink.git
cd GramaLink
```

### Step 2: Install project dependencies

Follow the repository's workspace configuration and install dependencies from the project root:

```bash
npm install
```

### Step 3: Configure environment variables

Create `.env` from `.env.example`.

Configure your local PostgreSQL connection and other required variables.

For a local PostgreSQL installation, the database host is normally `localhost`, unlike the Docker Compose service hostname `postgres`.

### Step 4: Generate the Prisma client

```bash
npm run prisma:generate
```

### Step 5: Apply database migrations

```bash
npm run prisma:deploy
```

### Step 6: Start the application

Use the scripts defined in the root and workspace `package.json` files.

The Express server serves the production frontend build from `frontend/dist`. For frontend development with Vite, use the frontend development script and the configured backend API connection.

Refer to the package scripts before choosing development commands.

---

## 🎙 Voice and AI Integration

GramaLink uses browser speech capabilities and optional Google Gemini integration.

### Supported voice languages

| Language | Locale |
|---|---|
| English (India) | en-IN |
| Telugu (India) | te-IN |

### Voice technologies

- Web Speech API: Speech recognition.
- Speech Synthesis API: Spoken responses.
- Local voice parser: Basic command interpretation.
- Gemini API: AI-assisted interpretation of more complex voice requests.
- Typed input: Alternative interaction when speech recognition is unavailable.

### Gemini configuration

Gemini is optional for basic application startup.

To enable AI-assisted interpretation, configure a valid API key in the environment file using the variable name defined in `.env.example`.

Never commit the key to GitHub.

---

## ℹ️ Current Implementation Notes

GramaLink is a working prototype under development. The following limitations are important to understand:

1. **Hybrid persistence:** Marketplace products, orders, and selected user information use PostgreSQL. Some Shopping Assistance, Parcel Transportation, and supplemental metadata still use in-memory storage.
2. **Restart behavior:** In-memory records may be lost when the backend process restarts.
3. **Initial data:** A fresh database may require manual seeding before product discovery and multi-user demonstration workflows are populated.
4. **Location dataset:** Current village and mandal coverage is a limited demonstration dataset, not a complete nationwide location database.
5. **Authentication:** The current backend actor-resolution mechanism is not production-grade authentication. Do not use it to protect real personal or financial information.
6. **External integrations:** Firebase sign-in and Gemini functionality may require additional configuration and have not been verified in every deployment environment.
7. **Browser compatibility:** Voice recognition depends on browser support and microphone permissions.

These limitations do not prevent the prototype from demonstrating its intended workflows, but they should be considered during testing and further development.

---

## 🔐 Security and Privacy

GramaLink is a prototype and is not yet ready for handling sensitive production data.

Before a production deployment, the following improvements are required:

- Verified backend authentication.
- Role-based authorization.
- Secure API access.
- Protection of user contact details and addresses.
- Input validation and request sanitization.
- Secure secret management.
- Database access restrictions.
- Audit logging and appropriate data retention.
- HTTPS for deployed environments.

Never use real sensitive user information in public demonstrations.

---

## 🚀 Future Enhancements

Potential future improvements include:

- Complete PostgreSQL persistence for all workflows.
- Strong authentication and role-based access control.
- Expanded village, mandal, and district datasets.
- Improved route-based driver matching.
- More advanced voice understanding.
- Better document and PDF extraction.
- Notifications for order and delivery status.
- Improved analytics and administrative tools.
- Production-ready privacy and security controls.
- Broader deployment and scalability support.

---

## 🛠 Troubleshooting

### 1. Docker command not recognized

Check that Docker Desktop is installed and running.

```bash
docker --version
docker compose version
```

### 2. PostgreSQL password error

Check that `.env` exists in the root directory and contains a non-empty `POSTGRES_PASSWORD`.

### 3. Application cannot connect to PostgreSQL

Check the service status:

```bash
docker compose ps
```

Inspect database logs:

```bash
docker compose logs --tail=100 postgres
```

Inspect application logs:

```bash
docker compose logs --tail=100 app
```

When running inside Docker Compose, the database hostname must use the Compose service name rather than `localhost`.

### 4. Application is not opening

Check whether port 3000 is already being used by another application.

```bash
docker compose ps
docker compose logs --tail=100 app
```

### 5. Marketplace has no products

Check whether the database has been seeded:

```bash
docker compose exec app npm run prisma:seed
```

### 6. Voice assistant is not recognizing speech

- Allow microphone permissions.
- Check browser speech recognition support.
- Try a supported browser.
- Check the selected voice language.
- Use the text input fallback if speech recognition is unavailable.

### 7. Gemini is unavailable

Check the Gemini environment configuration. Basic application startup should not require a Gemini API key.

---

## 🤝 Contributing

Contributions and suggestions are welcome.

If you want to improve GramaLink:

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a pull request with a clear description.

Please avoid committing credentials, `.env` files, or personal information.

---

## 📄 License

A license should be added to the repository before others are granted explicit permission to reuse, modify, or distribute the project.

---

## 🌾 Our Vision

**GramaLink — Connecting Rural Communities Through Voice, Commerce, and Local Transportation.**

Built with the goal of making digital commerce more accessible to everyone, including people who prefer speaking over typing.

GitHub Repository: https://github.com/Prathap1003/GramaLink
