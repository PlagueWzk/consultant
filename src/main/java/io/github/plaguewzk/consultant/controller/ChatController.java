package io.github.plaguewzk.consultant.controller;

import io.github.plaguewzk.consultant.aiservice.ConsultantService;
import io.github.plaguewzk.consultant.aiservice.StreamingConsultantService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Flux;

import java.time.Duration;

/**
 * Created on 2026/8/11 13:35
 *
 * @author PlagueWZK
 */

@RestController
public class ChatController {
    /**
     * 思考期心跳标记。deepseek-v4-pro 思考阶段只产出 reasoning_content,
     * langchain4j 的 Flux<String> 只映射 content,导致思考期没有任何元素下发。
     * 期间定期下发该标记,前端据此刷新"思考中(已 N 秒)"提示。
     * 内容文本不可能包含 NUL,标记不会与正文混淆。
     */
    private static final String HEARTBEAT = "\u0000HB\u0000";

    @Autowired
    private ConsultantService consultantService;
    @Autowired
    private StreamingConsultantService streamingConsultantService;

    @RequestMapping("/chat")
    public String chat(String message) {
        return consultantService.chat(message);
    }

    @RequestMapping(value = "/streamingChat", produces = "text/html;charset=utf-8")
    public Flux<String> streamingChat(String memoryId, String message) {
        Flux<String> content = streamingConsultantService.chat(memoryId, message).publish().autoConnect(1);
        // 思考期每隔 5 秒发一个心跳,首个正文 token 到达后自动停止
        Flux<String> heartbeat = Flux.interval(Duration.ofSeconds(5))
                .map(i -> HEARTBEAT)
                .takeUntilOther(content);
        return Flux.merge(content, heartbeat);
    }
}
