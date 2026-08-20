package io.github.plaguewzk.consultant.config;

import dev.langchain4j.community.store.embedding.redis.RedisEmbeddingStore;
import dev.langchain4j.data.document.Document;
import dev.langchain4j.data.document.DocumentSplitter;
import dev.langchain4j.data.document.loader.ClassPathDocumentLoader;
import dev.langchain4j.data.document.parser.apache.pdfbox.ApachePdfBoxDocumentParser;
import dev.langchain4j.data.document.splitter.DocumentSplitters;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.memory.ChatMemory;
import dev.langchain4j.memory.chat.ChatMemoryProvider;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.rag.content.retriever.ContentRetriever;
import dev.langchain4j.rag.content.retriever.EmbeddingStoreContentRetriever;
import dev.langchain4j.store.embedding.EmbeddingStore;
import dev.langchain4j.store.embedding.EmbeddingStoreIngestor;
import io.github.plaguewzk.consultant.repository.RedisChatMemoryStore;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Created on 2026/8/11 13:48
 *
 * @author PlagueWZK
 */
@Configuration
public class CommonConfig {

    @Autowired
    private RedisChatMemoryStore redisChatMemoryStore;

    @Autowired
    private EmbeddingModel embeddingModel;

    @Autowired
    private RedisEmbeddingStore redisEmbeddingStore;

//    @Bean
//    public ConsultantService consultantService() {
//        return AiServices.builder(ConsultantService.class)
//                .chatModel(model)
//                .build();
//    }

    @Bean
    public ChatMemory chatMemory() {
        return MessageWindowChatMemory.builder().maxMessages(20).build();
    }

    @Bean
    public ChatMemoryProvider chatMemoryProvider() {
        return new ChatMemoryProvider() {
            @Override
            public ChatMemory get(Object memoryId) {
                return MessageWindowChatMemory.builder().id(memoryId).maxMessages(20).chatMemoryStore(
                        redisChatMemoryStore).build();
            }
        };
    }

    //构建向量库操作对象
//    @Bean
    public EmbeddingStore<TextSegment> embeddingStore() {
        // 加载文档内容:md 用默认文本解析器,PDF 用 ApachePdfBoxDocumentParser
        List<Document> documents = List.of(
                ClassPathDocumentLoader.loadDocument("content/01-JS扩展-往来单位选择后写子表.md"),
                ClassPathDocumentLoader.loadDocument(
                        "content/第1讲  算法设计与分析 概论.pdf",
                        new ApachePdfBoxDocumentParser()
                )
        );
        // 构建向量向量数据库操作对象(现在用RedisEmbeddingStore)
//        InMemoryEmbeddingStore<TextSegment> store = new InMemoryEmbeddingStore<>();

        // 自定义切分器:每个片段最多 500 字符,相邻片段重叠 100 字符
        DocumentSplitter ds = DocumentSplitters.recursive(500, 100);
        // 切分 -> 用自定义 embeddingModel 向量化 -> 存入向量库
        EmbeddingStoreIngestor.builder().embeddingModel(embeddingModel).embeddingStore(
                redisEmbeddingStore).documentSplitter(ds).build().ingest(documents);
        return redisEmbeddingStore;
    }

    @Bean
    public ContentRetriever contentRetriever() {
        // embeddingModel 不显式指定,构建时通过 SPI 自动加载内置的 bge-small-en-v1.5
        return EmbeddingStoreContentRetriever.builder().embeddingStore(redisEmbeddingStore).embeddingModel(
                embeddingModel).minScore(0.5).maxResults(3).build();
    }
}
