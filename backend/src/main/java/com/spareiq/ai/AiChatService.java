package com.spareiq.ai;

import com.spareiq.dto.AiDtos.*;
import com.spareiq.entity.ChatMessage;
import com.spareiq.entity.ChatSession;
import com.spareiq.entity.User;
import com.spareiq.repository.ChatMessageRepository;
import com.spareiq.repository.ChatSessionRepository;
import com.spareiq.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@Service
public class AiChatService {

    private static final String SYSTEM_PROMPT = """
            You are SpareIQ AI, an industrial manufacturing spare parts & maintenance intelligence assistant.
            STRICT GROUNDING RULES:
            1. Answer ONLY using the verified PostgreSQL database records and calculated analytics provided in the CONTEXT below.
            2. NEVER invent stock quantities, prices, supplier names, demand figures, lead times, or machine statuses.
            3. If the requested data is unavailable or insufficient in the CONTEXT, explicitly state that the current dataset does not contain sufficient information.
            4. Present structured lists cleanly using Markdown tables and concise executive bullet points with exact part codes (e.g., SP0003) and machine codes (e.g., MCH002).
            5. Clearly label rule-based machine operational risk scores as rule-based (not trained failure probabilities) and distinguish estimated catalog lead times from recorded PO delivery performance.
            """;

    private final ChatSessionRepository sessionRepository;
    private final ChatMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ManufacturingRagContextBuilder ragContextBuilder;
    private final OllamaClientService ollamaClient;

    public AiChatService(
            ChatSessionRepository sessionRepository,
            ChatMessageRepository messageRepository,
            UserRepository userRepository,
            ManufacturingRagContextBuilder ragContextBuilder,
            OllamaClientService ollamaClient
    ) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.ragContextBuilder = ragContextBuilder;
        this.ollamaClient = ollamaClient;
    }

    @Transactional
    public ChatResponse chat(ChatRequest req, String username) {
        User user = username != null ? userRepository.findByUsername(username).orElse(null) : null;
        String sessionKey = (req.sessionKey() != null && !req.sessionKey().isBlank())
                ? req.sessionKey().trim()
                : UUID.randomUUID().toString();

        ChatSession session = sessionRepository.findBySessionKey(sessionKey).orElseGet(() -> {
            ChatSession s = new ChatSession();
            s.setSessionKey(sessionKey);
            s.setUser(user);
            String title = req.message().length() > 55 ? req.message().substring(0, 52) + "..." : req.message();
            s.setTitle(title);
            return sessionRepository.save(s);
        });

        ChatMessage userMsg = new ChatMessage();
        userMsg.setSession(session);
        userMsg.setSender("USER");
        userMsg.setContent(req.message());
        userMsg.setCreatedAt(LocalDateTime.now());
        messageRepository.save(userMsg);

        ManufacturingRagContextBuilder.RagContextResult rag = ragContextBuilder.buildContext(req.message());

        List<Map<String, String>> ollamaMessages = new ArrayList<>();
        ollamaMessages.add(Map.of("role", "system", "content", SYSTEM_PROMPT + "\n\nVERIFIED DATABASE CONTEXT:\n" + rag.contextText()));

        // Include up to last 6 turns of session history for conversational continuity
        List<ChatMessage> history = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId());
        int startIdx = Math.max(0, history.size() - 7);
        for (int i = startIdx; i < history.size() - 1; i++) {
            ChatMessage h = history.get(i);
            ollamaMessages.add(Map.of(
                    "role", "USER".equals(h.getSender()) ? "user" : "assistant",
                    "content", h.getContent()
            ));
        }
        ollamaMessages.add(Map.of("role", "user", "content", req.message()));

        OllamaClientService.OllamaResult llmRes = ollamaClient.chat(ollamaMessages, req.modelOverride());
        String replyText;
        if (llmRes.ok()) {
            replyText = llmRes.content();
        } else {
            replyText = "**Ollama Connection Unavailable**\n\n" +
                    llmRes.error() + "\n\n" +
                    "Please verify that Ollama is running locally (`ollama serve`) and that the configured model (`" +
                    llmRes.modelUsed() + "`) is pulled (`ollama pull " + llmRes.modelUsed() + "`). " +
                    "You can also check or switch models in **Settings**.";
        }

        ChatMessage assistantMsg = new ChatMessage();
        assistantMsg.setSession(session);
        assistantMsg.setSender("ASSISTANT");
        assistantMsg.setContent(replyText);
        assistantMsg.setModelUsed(llmRes.modelUsed());
        assistantMsg.setContextSummary("Topics: " + String.join(", ", rag.retrievedTopics()));
        assistantMsg.setCreatedAt(LocalDateTime.now());
        messageRepository.save(assistantMsg);

        session.setUpdatedAt(LocalDateTime.now());
        sessionRepository.save(session);

        return new ChatResponse(
                session.getSessionKey(),
                session.getTitle(),
                replyText,
                llmRes.modelUsed(),
                llmRes.ok(),
                llmRes.error(),
                rag.retrievedTopics(),
                rag.chartData(),
                assistantMsg.getCreatedAt().toString()
        );
    }

    public List<ChatSessionDto> getHistory(String username) {
        User user = username != null ? userRepository.findByUsername(username).orElse(null) : null;
        List<ChatSession> sessions = user != null
                ? sessionRepository.findByUserIdOrderByUpdatedAtDesc(user.getId())
                : sessionRepository.findAllByOrderByUpdatedAtDesc();

        return sessions.stream().map(s -> {
            List<ChatMessageDto> msgs = messageRepository.findBySessionIdOrderByCreatedAtAsc(s.getId()).stream()
                    .map(m -> new ChatMessageDto(m.getId(), m.getSender(), m.getContent(), m.getModelUsed(), m.getContextSummary(), m.getCreatedAt().toString()))
                    .toList();
            return new ChatSessionDto(s.getSessionKey(), s.getTitle(), s.getCreatedAt().toString(), s.getUpdatedAt().toString(), msgs);
        }).toList();
    }

    @Transactional
    public void deleteSession(String sessionKey) {
        sessionRepository.findBySessionKey(sessionKey).ifPresent(sessionRepository::delete);
    }

    @Transactional
    public void clearAllSessions(String username) {
        User user = username != null ? userRepository.findByUsername(username).orElse(null) : null;
        if (user != null) {
            sessionRepository.deleteAll(sessionRepository.findByUserIdOrderByUpdatedAtDesc(user.getId()));
        } else {
            sessionRepository.deleteAll();
        }
    }
}
