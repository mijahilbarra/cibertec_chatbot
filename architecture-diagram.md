# Cibertec Chatbot - Architecture Diagram

## 1. Core System Class Diagram

This diagram shows the foundational types, entities, external services, and utilities that form the backbone of the system.

```mermaid
classDiagram
    %% ========================================
    %% DOMAIN TYPES
    %% ========================================
    
    class ConversationState {
        <<enumeration>>
        NEW_USER
        AWAITING_NAME
        REGISTERED
        WALK_IN_REQUEST
        SCHEDULING
        SCHEDULING_DATE
        SCHEDULING_TIME_SLOT
        SCHEDULING_CONFIRM
        AGENT_REQUEST
        APPOINTMENT_CANCEL_CONFIRM
    }
    
    class SchedulingContext {
        <<interface>>
        +ConversationState state
        +string? date
        +string? timeSlot
        +string? timePeriod
        +string[]? availableSlots
        +string? requestedTime
    }
    
    %% ========================================
    %% WHATSAPP SERVICE TYPES
    %% ========================================
    
    class IncomingMessage {
        <<interface>>
        +string from
        +string messageId
        +string timestamp
        +string? text
        +string type
        +string? profileName
        +InteractiveReply? interactive
    }
    
    class InteractiveReply {
        <<interface>>
        +string type
        +ButtonReply? buttonReply
        +ListReply? listReply
    }
    
    class ButtonConfig {
        <<interface>>
        +string id
        +string title
    }
    
    class ListRowConfig {
        <<interface>>
        +string id
        +string title
        +string? description
    }
    
    class ListSectionConfig {
        <<interface>>
        +string? title
        +ListRowConfig[] rows
    }
    
    %% ========================================
    %% ENTITY TYPES
    %% ========================================
    
    class ChatbotUser {
        <<interface>>
        +string phone
        +string name
        +string createdAt
        +string lastInteraction
    }
    
    class ChatMessage {
        <<interface>>
        +ChatRole role
        +string message
        +Timestamp timestamp
    }
    
    class Appointment {
        <<interface>>
        +string userId
        +string phone
        +string userName
        +Timestamp date
        +string timeSlot
        +AppointmentStatus status
        +AppointmentType type
        +Timestamp createdAt
        +Timestamp updatedAt
    }
    
    class TimeSlotConfig {
        <<interface>>
        +string[] mañana
        +string[] tarde
        +string[] noche
    }
    
    %% ========================================
    %% CONFIG MODULE
    %% ========================================
    
    class FirebaseConfig {
        <<module>>
        +initializeApp() FirebaseApp
    }
    
    class SecretsConfig {
        <<module>>
        +WHATSAPP_TOKEN
        +WHATSAPP_PHONE_NUMBER_ID
        +WHATSAPP_VERIFY_TOKEN
        +GEMINI_API_KEY
        +GEMINI_API_MODEL
    }
    
    %% ========================================
    %% ENTITIES (Feature Slices)
    %% ========================================
    
    class UserEntity {
        <<entity>>
        +ChatbotUser interface
        +getOrCreateUser(phone) Promise
        +updateUserName(phone, name) Promise
        +updateUserLastInteraction(phone) Promise
    }
    
    class ChatEntity {
        <<entity>>
        +ChatRole type
        +ChatMessage interface
        +saveChatMessage(phone, role, message) Promise
        +getChatHistory(phone, limit) Promise
    }
    
    class AppointmentEntity {
        <<entity>>
        +Appointment interface
        +TimeSlotConfig interface
        +TIME_SLOTS config
        +ALL_TIME_SLOTS array
        +BUSINESS_HOURS config
        +createAppointment(...) Promise
        +getAvailableSlots(date, slots) Promise
        +getUserAppointments(phone) Promise
        +getActiveAppointments(phone) Promise
        +cancelAppointment(id) Promise
        +updateAppointmentStatus(id, status) Promise
        +getAppointmentById(id) Promise
        +getTimeSlotsByPeriod(period) string[]
        +formatTimeSlotForDisplay(slot) string
        +isDateWithinBookingRange(date) bool
        +isTimeSlotBookable(date, slot) bool
    }
    
    %% ========================================
    %% EXTERNAL SERVICES
    %% ========================================
    
    class WhatsAppService {
        <<service>>
        +IncomingMessage interface
        +InteractiveReply interface
        +ButtonConfig interface
        +ListRowConfig interface
        +ListSectionConfig interface
        +sendWhatsappTextMessage(...) Promise
        +sendInteractiveButtonMessage(...) Promise
        +sendInteractiveListMessage(...) Promise
    }
    
    class GeminiService {
        <<service>>
        +DateTimeExtractionResult interface
        +extractDateTimeFromMessage(message) Promise
        +callGeminiWithStructuredOutput(...) Promise
    }
    
    %% ========================================
    %% UTILITIES
    %% ========================================
    
    class MessageParser {
        <<utility>>
        +parseWhatsAppMessage(message, contacts) IncomingMessage
    }
    
    %% ========================================
    %% RELATIONSHIPS
    %% ========================================
    
    %% Type Relationships
    IncomingMessage --> InteractiveReply : contains
    ListSectionConfig --> ListRowConfig : contains
    SchedulingContext --> ConversationState : uses
    
    %% Entity Type Relationships
    UserEntity --> ChatbotUser : defines
    ChatEntity --> ChatMessage : defines
    AppointmentEntity --> Appointment : defines
    AppointmentEntity --> TimeSlotConfig : uses
    
    %% Entity Dependencies
    ChatEntity ..> UserEntity : uses
    
    %% Service Type Relationships
    WhatsAppService --> IncomingMessage : defines
    WhatsAppService --> ButtonConfig : uses
    WhatsAppService --> ListSectionConfig : uses
    
    %% Utility Dependencies
    MessageParser ..> WhatsAppService : uses types
    MessageParser --> IncomingMessage : creates
    
    %% Config Dependencies
    UserEntity ..> FirebaseConfig : uses
    ChatEntity ..> FirebaseConfig : uses
    AppointmentEntity ..> FirebaseConfig : uses
```

---

## 2. Processes & Workflow Diagram

This diagram shows the business process layer and how workflows orchestrate entities and services.

```mermaid
classDiagram
    %% ========================================
    %% CORE COMPONENTS (simplified references)
    %% ========================================
    
    class UserEntity {
        <<entity>>
        +getOrCreateUser(phone)
        +updateUserName(phone, name)
    }
    
    class AppointmentEntity {
        <<entity>>
        +createAppointment(...)
        +getActiveAppointments(phone)
        +cancelAppointment(id)
        +getAvailableSlots(date, slots)
    }
    
    class WhatsAppService {
        <<service>>
        +sendWhatsappTextMessage(...)
        +sendInteractiveButtonMessage(...)
    }
    
    class GeminiService {
        <<service>>
        +extractDateTimeFromMessage(message)
    }
    
    class ConversationState {
        <<enumeration>>
        NEW_USER
        AWAITING_NAME
        REGISTERED
        SCHEDULING
        WALK_IN_REQUEST
        AGENT_REQUEST
    }
    
    %% ========================================
    %% STATE MANAGEMENT
    %% ========================================
    
    class StateManager {
        <<module>>
        +getConversationState(phone) Promise~ConversationState~
    }
    
    %% ========================================
    %% MESSAGE ORCHESTRATION
    %% ========================================
    
    class MessageProcessor {
        <<orchestrator>>
        +processMessage(message, token, phoneId) Promise
        -routeMessageByState(state, phone, text, ...) Promise
    }
    
    %% ========================================
    %% BUSINESS PROCESSES
    %% ========================================
    
    class UserRegistrationProcess {
        <<process>>
        +pendingRegistrations Map
        +handleNewUser(phone, profileName) Promise~string~
        +handleNameResponse(phone, response) Promise~string~
    }
    
    class MainMenuProcess {
        <<process>>
        +conversationContexts Map
        +handleRegisteredUser(phone, message, buttonId, ...) Promise~string~
        +getMainMenuButtons(phone) Promise~ButtonConfig[]~
        +hasActiveAppointment(phone) Promise~boolean~
    }
    
    class AppointmentSchedulingProcess {
        <<process>>
        +schedulingContexts Map
        +handleSchedulingRequest(phone) Promise~string~
        +handleSchedulingFlow(phone, message, buttonId) Promise~string~
        -handleSchedulingDateInput(phone, message) Promise~string~
        -handleSchedulingTimeSlotSelection(phone, message) Promise~string~
        -handleSchedulingConfirm(phone, message, buttonId) Promise~string~
    }
    
    class AppointmentCancellationProcess {
        <<process>>
        +handleCancelAppointmentRequest(phone) Promise~string~
        +handleCancelAppointmentConfirm(phone, confirmation, buttonId) Promise~string~
        +handleViewAppointment(phone) Promise~string~
    }
    
    class WalkInProcess {
        <<process>>
        +handleWalkInRequest(phone, userId, userName) Promise~string~
    }
    
    class AgentRequestProcess {
        <<process>>
        +handleAgentRequest(phone) Promise~string~
    }
    
    %% ========================================
    %% HTTP HANDLERS
    %% ========================================
    
    class WebhookHandler {
        <<handler>>
        +handleIncomingMessage(req, res, token, phoneId) Promise
    }
    
    class WhatsAppWebhookFunction {
        <<Firebase Function>>
        +whatsappWebhook(req, res) Promise
    }
    
    %% ========================================
    %% PROCESS RELATIONSHIPS
    %% ========================================
    
    %% Message Flow
    WebhookHandler ..> MessageProcessor : delegates to
    WhatsAppWebhookFunction ..> WebhookHandler : calls
    
    %% State & Routing
    MessageProcessor ..> StateManager : gets state
    StateManager ..> ConversationState : returns
    StateManager ..> UserEntity : checks user
    StateManager ..> UserRegistrationProcess : checks registration
    
    %% Process Routing
    MessageProcessor ..> UserRegistrationProcess : routes NEW_USER
    MessageProcessor ..> MainMenuProcess : routes REGISTERED
    MessageProcessor ..> WhatsAppService : sends messages
    
    %% User Registration Dependencies
    UserRegistrationProcess ..> UserEntity : creates/updates user
    
    %% Main Menu Dependencies
    MainMenuProcess ..> UserEntity : gets user data
    MainMenuProcess ..> AppointmentEntity : checks appointments
    MainMenuProcess ..> WalkInProcess : delegates walk-in
    MainMenuProcess ..> AppointmentSchedulingProcess : delegates scheduling
    MainMenuProcess ..> AppointmentCancellationProcess : delegates cancellation
    MainMenuProcess ..> AgentRequestProcess : delegates agent
    
    %% Scheduling Process Dependencies
    AppointmentSchedulingProcess ..> UserEntity : gets user data
    AppointmentSchedulingProcess ..> AppointmentEntity : manages appointments
    AppointmentSchedulingProcess ..> GeminiService : extracts date/time
    AppointmentSchedulingProcess ..> MainMenuProcess : shares contexts
    
    %% Cancellation Process Dependencies
    AppointmentCancellationProcess ..> AppointmentEntity : cancels/views
    
    %% Walk-In Process Dependencies
    WalkInProcess ..> AppointmentEntity : creates walk-in
    
    %% Process Coordination
    note for MainMenuProcess "Central hub that delegates\nto specialized processes"
    note for AppointmentSchedulingProcess "Complex multi-step workflow\nwith AI integration"
    note for MessageProcessor "Orchestrates all processes\nbased on conversation state"
```

---

## Architecture Overview

### 1. **Config Layer** (`src/config/`)
- **Firebase Admin**: Initializes Firebase Admin SDK for Firestore access
- **Secrets**: Manages environment variables and API keys (WhatsApp, Gemini)

### 2. **Entities Layer** (`src/entities/`) - Feature Slice Architecture
Each entity encapsulates types, services, and domain logic for a specific domain concept:

- **User Entity** (`entities/user/`)
  - Types: `ChatbotUser`
  - Services: User management operations (creation, updates, retrieval)
  - Handles user data persistence and retrieval

- **Chat Entity** (`entities/chat/`)
  - Types: `ChatMessage`, `ChatRole`
  - Services: Chat history and message management
  - Manages conversation history storage

- **Appointment Entity** (`entities/appointment/`)
  - Types: `Appointment`, `AppointmentStatus`, `AppointmentType`, `TimeSlotConfig`
  - Services: Appointment CRUD operations, availability checking
  - TimeSlots: Business hours, time slot configuration, validation logic
  - Complete domain logic for appointment scheduling

### 3. **Types Layer** (`src/types/`)
- **Conversation Types**: Pure domain types for conversation flow
  - `ConversationState` enum: User conversation states
  - `SchedulingContext`: Scheduling session data
- No external API types (those live with services)

### 4. **Services Layer** (`src/services/`)
External API Integration Services (isolated from business logic):

- **WhatsApp Service** (`services/whatsapp/`)
  - Types: `IncomingMessage`, `InteractiveReply`, `ButtonConfig`, `ListRowConfig`, `ListSectionConfig`
  - Services: WhatsApp Business API communication
  - Encapsulates all WhatsApp-specific logic

- **Gemini Service** (`services/gemini.ts`)
  - AI-powered natural language processing
  - Date/time extraction from user messages
  - Structured output generation

### 5. **Processes Layer** (`src/processes/`)
Business workflow orchestration (the "use cases" of the system):

- **User Registration** (`processes/user-registration/`)
  - Handles new user onboarding
  - Name collection and confirmation
  - Manages `pendingRegistrations` state

- **Main Menu** (`processes/main-menu/`)
  - Central routing for registered users
  - Dynamic menu button generation
  - Intent detection and command handling
  - Manages `conversationContexts` state

- **Appointment Scheduling** (`processes/appointment-scheduling/`)
  - Complete booking workflow
  - Date/time input processing
  - Slot selection and confirmation
  - Manages `schedulingContexts` state

- **Appointment Cancellation** (`processes/appointment-cancellation/`)
  - Cancellation request and confirmation
  - Appointment viewing
  - Status updates

- **Walk-In** (`processes/walk-in/`)
  - Immediate appointment creation
  - "Atenderme ahora" flow

- **Agent Request** (`processes/agent-request/`)
  - Human agent handoff
  - "Conversar con alguien" flow

- **Message Processor** (`processes/message-processor.ts`)
  - Orchestrates all processes
  - State-based routing
  - Message sending coordination

- **State Manager** (`processes/state-manager.ts`)
  - Determines user conversation state
  - Checks registration status

### 6. **Handlers Layer** (`src/handlers/`)
HTTP endpoints and webhook handlers for Firebase Functions:
- **Webhook Verification**: Handles Meta webhook verification
- **Webhook Message**: Processes incoming WhatsApp messages
- **WhatsApp Send**: Manual message sending endpoint
- **Hello World**: Health check endpoint

### 7. **Utils Layer** (`src/utils/`)
- **Parser**: Transforms WhatsApp webhook payloads into structured `IncomingMessage` objects

---

## Data Flow Sequence

```mermaid
sequenceDiagram
    participant User
    participant WhatsApp API
    participant Webhook
    participant MessageProcessor
    participant StateManager
    participant Process
    participant Entity
    participant Service
    
    User->>WhatsApp API: Sends message
    WhatsApp API->>Webhook: POST webhook event
    Webhook->>MessageProcessor: Parsed IncomingMessage
    MessageProcessor->>StateManager: Get conversation state
    StateManager->>Entity: Check user in DB
    Entity-->>StateManager: User state
    StateManager-->>MessageProcessor: ConversationState
    MessageProcessor->>Process: Route by state
    Process->>Entity: Business logic (DB operations)
    Entity-->>Process: Results
    Process->>Service: AI processing (if needed)
    Service-->>Process: AI results
    Process-->>MessageProcessor: Response message
    MessageProcessor->>Service: Send WhatsApp message
    Service->>WhatsApp API: API call
    WhatsApp API->>User: Delivers message
```

---

## Key Design Patterns

1. **Feature Slice Architecture**: Related types and services grouped by domain/entity
2. **Vertical Slice Pattern**: Each entity is self-contained with its types, services, and domain logic
3. **Process Pattern**: Business workflows isolated in dedicated process modules
4. **State Machine Pattern**: User conversations follow a defined state flow
5. **Strategy Pattern**: Different process handlers for different conversation states
6. **Repository Pattern**: Entity services abstract database operations
7. **Factory Pattern**: Message parser creates structured objects from raw data
8. **Separation of Concerns**: External APIs isolated from business logic

---

## Database Schema

### Collections

**chatbot_users/**
```
{
  phone: string
  name: string
  createdAt: Timestamp
  lastInteraction: Timestamp
}
```

**chatbot_users/{userId}/chat/{chatId}**
```
{
  createdAt: Timestamp
  lastInteraction: Timestamp
  messages: ChatMessage[]
}
```

**appointments/**
```
{
  userId: string
  phone: string
  userName: string
  date: Timestamp
  timeSlot: string
  status: "pending" | "confirmed" | "completed" | "cancelled"
  type: "walk-in" | "scheduled"
  createdAt: Timestamp
  updatedAt: Timestamp
}
```

---

## Architecture Improvements (Post-Refactoring)

### Before (Issues):
- ❌ WhatsApp types mixed with domain types
- ❌ TimeSlots in config (should be domain logic)
- ❌ Vague "Conversation" layer name
- ❌ Monolithic handlers file (878 lines)

### After (Improvements):
- ✅ WhatsApp types colocated with WhatsApp service
- ✅ TimeSlots integrated into Appointment entity
- ✅ Clear "Processes" layer for business workflows
- ✅ Each process in its own module (50-400 lines)
- ✅ True feature slice architecture
- ✅ Clear separation: Entities (domain) vs Services (external) vs Processes (workflows)
