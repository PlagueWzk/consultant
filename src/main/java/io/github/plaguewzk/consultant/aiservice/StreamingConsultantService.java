package io.github.plaguewzk.consultant.aiservice;

import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.spring.AiService;
import dev.langchain4j.service.spring.AiServiceWiringMode;
import reactor.core.publisher.Flux;

/**
 * Created on 2026/8/13 10:10
 *
 * @author PlagueWZK
 */

/**
 * AI 服务装配配置(EXPLICIT 模式:严格按 bean 名从 Spring 容器查找并注入)。
 * <p>
 * wiringMode = EXPLICIT —— 装配关系由此处给出的名字显式决定,而非按类型自动匹配;
 * streamingChatModel = "openAiStreamingChatModel" —— 流式聊天模型 bean 名,由
 * OpenAiAutoConfiguration 根据 langchain4j.open-ai.streaming-chat-model 配置自动创建;
 * chatMemoryProvider = "chatMemoryProvider" —— 默认记忆提供者 bean,负责按 chat 方法的
 * {@code @MemoryId} 提供并隔离每份会话记忆。
 */
@AiService(
        wiringMode = AiServiceWiringMode.EXPLICIT,
        streamingChatModel = "openAiStreamingChatModel",
        chatMemoryProvider = "chatMemoryProvider",
        contentRetriever = "contentRetriever",
        //配置向量数据库检索对象
        tools = "reservationTool"
)
public interface StreamingConsultantService {
    @SystemMessage("你是一个综合聊天助手,但是你不能回答任何与政治相关的话题.")
    Flux<String> chat(@MemoryId String memoryId, @UserMessage String message);
}
