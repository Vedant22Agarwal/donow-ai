# DoNow AI 🚀

### From intention to execution.

**Stop procrastinating. Start doing now.**

<p align="center">
  <strong>An AI-powered execution assistant that turns intentions into action.</strong>
</p>

DoNow AI helps students and working professionals overcome procrastination by transforming vague goals into actionable tasks, intelligently prioritizing work, planning daily schedules, and adapting plans as priorities change.

Built for the **Sarvam AI Year-End Hackathon — Track 5: Stop Procrastinating**.

---

## 🌐 Live Application

| Resource | Link |
|---|---|
| 🚀 Live Frontend | [Visit DoNow AI](https://donow-ai.vercel.app/) |
| ⚙️ Backend API | [Backend API](https://donow-ai-backend.onrender.com) |
| 📦 GitHub Repository | [DoNow AI](https://github.com/Vedant22Agarwal/donow-ai) |
| 🎬 Demo Video | [Demo](https://drive.google.com/file/d/1_N_dnje8yIl2R6okVIiS2VaKpOo7TmUq/view?usp=sharing) |

---

## ✨ The Problem

We all have goals, deadlines, and things we want to accomplish. But knowing what to do is different from actually doing it.

People often struggle with:

- Turning vague goals into actionable steps.
- Deciding what deserves attention first.
- Managing competing priorities and deadlines.
- Staying consistent with their plans.
- Adjusting schedules when things don't go as expected.

Traditional productivity tools help people organize tasks, but they don't actively help them overcome the gap between planning and execution.

## 💡 Our Solution

DoNow AI bridges the gap between intention and execution.

Users can express their goals through natural language or voice. The AI understands their intent, creates actionable plans, evaluates priorities, and helps them stay on track through progress tracking and adaptive replanning.

**The goal is not just to help users plan better. It is to help them execute.**

---

## 🌟 Key Features

- **AI-powered planning:** Transform vague goals into actionable tasks.
- **Intelligent prioritization:** Identify which goals and tasks deserve attention first.
- **Adaptive scheduling:** Adjust plans when priorities or schedules change.
- **Voice interaction:** Interact using voice instead of relying only on text.
- **Progress tracking:** Track tasks and monitor execution.
- **AI-generated audio:** Generate personalized speech and multilingual dubbed content.
- **Personalized experience:** Account-based workflows and user preferences.

---

## 🧠 Sarvam AI Integrations

Sarvam AI is at the heart of DoNow AI, powering its intelligence, decision-making, and voice capabilities.

| Sarvam Product | Integration in DoNow AI |
|---|---|
| Sarvam 105B | Natural-language understanding and AI reasoning |
| Sarvam Prism | Intelligent evaluation and decision-making |
| Saaras | Speech recognition and transcription |
| Bulbul | Text-to-speech generation |
| Dictate | Voice-to-text interaction |
| Voice Agents | Conversational voice experiences |
| Content Studio | Video dubbing and instant voice cloning |

**Seven selected Sarvam AI integrations are part of the project.**

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User] --> B[React Frontend]
    B --> C[Express REST API]

    C --> D[Authentication]
    C --> E[Goals & Tasks]
    C --> F[AI Assistant]
    C --> G[Voice Services]
    C --> H[Content Studio]

    F --> I[Intent Detection]
    I --> J[Decision Context]
    J --> K[Sarvam Prism]
    F --> L[Sarvam 105B]

    G --> M[Saaras]
    G --> N[Bulbul]
    G --> O[Dictate]
    G --> P[Voice Agents]

    H --> Q[Dubbing]
    H --> R[Instant Voice Cloning]

    D --> S[(MongoDB Atlas)]
    E --> S
    F --> S
    H --> S
```

---

## 🛠️ Technology Stack

### Frontend
- React.js
- Vite
- JavaScript
- Axios

### Backend
- Node.js
- Express.js
- JavaScript (ES Modules)
- REST APIs
- JWT authentication with HTTP-only cookies

### Database
- MongoDB Atlas
- Mongoose

### AI & Voice
- Sarvam 105B
- Sarvam Prism
- Saaras
- Bulbul
- Dictate
- Voice Agents
- Content Studio

### Deployment
- Vercel — Frontend
- Render — Backend
- MongoDB Atlas — Database

---

## 📁 Project Structure

```text
donow-ai/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── server.js
│   ├── package.json
│   └── src/
│       ├── modules/
│       │   ├── assistant/
│       │   └── content-studio/
│       ├── routes/
│       ├── middleware/
│       ├── models/
│       ├── config/
│       └── ...
│
└── README.md
```

---

## ⚙️ Getting Started

### Prerequisites

- Node.js and npm
- MongoDB Atlas account
- Sarvam AI API key

### 1. Clone the repository

```bash
git clone https://github.com/Vedant22Agarwal/donow-ai.git
cd donow-ai
```

### 2. Configure and start the backend

Open the first terminal:

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend/` directory.

```env
PORT=4000
CLIENT_URL=http://localhost:5173

MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret

# Sarvam AI
SARVAM_API_KEY=your_sarvam_api_key

# Sarvam Models
SARVAM_MODEL=your_chat_model
SARVAM_RECOMMENDATION_TIMEOUT=55000

SARVAM_STT_MODEL=your_stt_model
SARVAM_TTS_MODEL=your_tts_model
SARVAM_TRANSLATE_MODEL=your_translation_model
SARVAM_TRANSLATE_TIMEOUT=55000

# Sarvam Dictate
SARVAM_DICTATE_MODEL=your_dictate_model
SARVAM_DICTATE_TIMEOUT=55000
SARVAM_DICTATE_JOB_TIMEOUT=120000
SARVAM_DICTATE_MAX_UPLOAD_BYTES=26214400

# Sarvam Prism
SARVAM_PRISM_MODEL=sarvam-prism
SARVAM_PRISM_TIMEOUT=55000

# Sarvam Voice Agents
SARVAM_VOICE_AGENT_API_KEY=your_voice_agent_api_key
```

Replace placeholder values with the actual credentials and model identifiers used by your implementation. Configure optional values according to your backend defaults.

Start the backend using the development script configured in `backend/package.json`.

### 3. Configure and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the `frontend/` directory.

```env
VITE_API_URL=http://localhost:4000/api
```

Start the frontend:

```bash
npm run dev
```

The frontend will be available at the Vite development URL shown in your terminal.

---

## 🔐 Environment Configuration

DoNow AI uses environment variables for backend configuration, database connectivity, authentication, and Sarvam AI integrations.

### Backend Environment Variables

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port |
| `CLIENT_URL` | Frontend origin allowed by CORS |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Authentication token signing secret |
| `SARVAM_API_KEY` | Sarvam AI API authentication |
| `SARVAM_MODEL` | Main Sarvam chat model |
| `SARVAM_RECOMMENDATION_TIMEOUT` | Recommendation request timeout |
| `SARVAM_STT_MODEL` | Speech-to-text model |
| `SARVAM_TTS_MODEL` | Text-to-speech model |
| `SARVAM_TRANSLATE_MODEL` | Translation model |
| `SARVAM_TRANSLATE_TIMEOUT` | Translation request timeout |
| `SARVAM_DICTATE_MODEL` | Dictate model |
| `SARVAM_DICTATE_TIMEOUT` | Dictate request timeout |
| `SARVAM_DICTATE_JOB_TIMEOUT` | Dictate job timeout |
| `SARVAM_DICTATE_MAX_UPLOAD_BYTES` | Maximum Dictate upload size |
| `SARVAM_PRISM_MODEL` | Prism evaluation model |
| `SARVAM_PRISM_TIMEOUT` | Prism request timeout |
| `SARVAM_VOICE_AGENT_API_KEY` | Voice Agents API authentication |

### Frontend Environment Variables

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Backend API base URL |

### Production Configuration

When deploying:

- Set backend variables in the Render environment dashboard.
- Set `CLIENT_URL` to `https://donow-ai.vercel.app`.
- Set `VITE_API_URL` to `https://donow-ai-backend.onrender.com/api`.
- Use your production MongoDB Atlas connection string.
- Use a strong production JWT secret.
- Configure the Sarvam credentials and model identifiers required by the backend.

### Security Guidelines

- Never commit `.env` files.
- Never expose Sarvam API keys in frontend code.
- Keep JWT secrets private.
- Use HTTP-only, secure cookies in production.
- Configure CORS to allow only trusted frontend origins.
- Do not store temporary signed media download URLs in the database.

---

## 🚀 Deployment

The application uses an independently deployed frontend and backend.

| Component | Hosting | Deployment URL |
|---|---|---|
| Frontend | Vercel | [donow-ai.vercel.app](https://donow-ai.vercel.app/) |
| Backend | Render | [donow-ai-backend.onrender.com](https://donow-ai-backend.onrender.com) |
| Database | MongoDB Atlas | Private connection |

The frontend and backend communicate through the production API URL.

---

## 🎯 Hackathon Evaluation Goals

DoNow AI is being developed with the following judging criteria in mind.

### Project Progress Stages

| Stage | Points | Requirement |
|---|---:|---|
| Started | 10 | Public repository and at least one Sarvam API integration |
| Building | 30 | Core feature works end-to-end through a live application or demo |
| Shipped | 50 | Final submission with setup instructions and a working link or demo video |

### Project Score

| Evaluation Criterion | Maximum |
|---|---:|
| Does it work? | 10 |
| Sarvam depth | 10 |
| Usefulness | 10 |
| Originality | 10 |
| Polish | 10 |
| **Total** | **50** |

Our target is to reach the Shipped stage with a fully working end-to-end experience and a polished demonstration.

---

## 🔮 Vision

DoNow AI aims to become more than a task manager.

It is an intelligent execution companion that helps people move from deciding what matters to actually getting it done.

**Stop planning endlessly. Start doing now.**

---

## 👨‍💻 Author

**Vedant Agarwal**

B.Tech | IIT (ISM) Dhanbad

- [GitHub Profile](https://github.com/Vedant22Agarwal)
- [Project Repository](https://github.com/Vedant22Agarwal/donow-ai)

---

Built with ❤️ using Sarvam AI.