package com.talentra.portal.ai;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OpenAiService {
    private final String apiKey;
    private final String model;
    private final RestClient client;

    public OpenAiService(@Value("${app.ai.openai-api-key:}") String apiKey,
                         @Value("${app.ai.openai-base-url:https://api.openai.com/v1}") String baseUrl,
                         @Value("${app.ai.model:gpt-4o-mini}") String model,
                         RestClient.Builder builder) {
        this.apiKey = apiKey;
        this.model = model;
        this.client = builder.baseUrl(baseUrl).build();
    }

    public AiDtos.TextResponse generate(String systemPrompt, String userPrompt) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "AI service is not configured");
        }
        try {
            Map<String, Object> response = client.post()
                .uri("/chat/completions")
                .headers(headers -> headers.setBearerAuth(apiKey))
                .body(Map.of(
                    "model", model,
                    "temperature", 0.3,
                    "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userPrompt)
                    )
                ))
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});
            if (response == null || !(response.get("choices") instanceof List<?> choices) || choices.isEmpty()
                || !(choices.get(0) instanceof Map<?, ?> choice)
                || !(choice.get("message") instanceof Map<?, ?> message)
                || !(message.get("content") instanceof String text) || text.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI provider returned an empty response");
            }
            return new AiDtos.TextResponse(text.trim(), model);
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (Exception exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "AI provider request failed", exception);
        }
    }
}
