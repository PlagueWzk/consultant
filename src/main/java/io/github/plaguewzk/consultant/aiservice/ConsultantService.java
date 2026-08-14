package io.github.plaguewzk.consultant.aiservice;

import dev.langchain4j.service.spring.AiService;

/**
 * Created on 2026/8/11 13:47
 *
 * @author PlagueWZK
 */

//@AiService(
//        wiringMode = AiServiceWiringMode.EXPLICIT,
//        chatModel = "openAiChatModel"
//)
@AiService
public interface ConsultantService {
    //用于AI聊天
    String chat(String message);
}
