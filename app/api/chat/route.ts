import { NextRequest } from 'next/server';
import OpenAI from 'openai';
import { getVectorSearchService } from '@/services/ai/vector-search';
import { getQueryParserService } from '@/services/ai/query-parser';
import { query } from '@/lib/database/client';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * POST /api/chat
 * Chat endpoint with RAG (Retrieval Augmented Generation)
 * Supports streaming responses
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      message,
      conversationId,
      filters = {},
      stream = true,
    } = body;

    if (!message) {
      return new Response(
        JSON.stringify({ error: 'Message is required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Step 1: Parse the query to extract structured filters and normalize language
    const queryParser = getQueryParserService();
    const parsedQuery = queryParser.parse(message);

    console.log('Parsed query:', {
      original: parsedQuery.originalQuery,
      normalized: parsedQuery.normalizedQuery,
      filters: parsedQuery.filters,
      extractedTerms: parsedQuery.extractedTerms,
    });

    // Merge parsed filters with any provided filters
    const mergedFilters = {
      ...filters,
      ...parsedQuery.filters,
    };

    // Step 2: Perform semantic search using normalized query
    const vectorSearch = getVectorSearchService();
    const searchQuery = parsedQuery.normalizedQuery;

    const searchResults = await vectorSearch.search(searchQuery, {
      limit: 5,
      minSimilarity: 0.3,
      filters: mergedFilters,
    });

    // Step 3: Build context from search results
    const context = searchResults
      .map((result, index) => {
        const { entityType, data, content } = result;

        let formattedData = '';
        if (entityType === 'suite' && data) {
          formattedData = `Suite ${data.suite_number} at ${data.building?.name}:
- Size: ${data.square_footage} sq ft
- Floor: ${data.floor_number}
- Type: ${data.workspace_type} (${data.layout_type} layout)
- Available: ${data.is_available ? 'Yes' : 'No'}
- Rate: ${data.rental_rate ? `$${data.rental_rate}` : 'Contact for pricing'}
- Location: ${data.building?.address}`;
        } else if (entityType === 'building' && data) {
          formattedData = `${data.name}:
- Address: ${data.address}
- Floors: ${data.total_floors}
- Built: ${data.year_built}
- Parking Ratio: ${data.parking_ratio}`;
        } else {
          formattedData = content;
        }

        return `[${index + 1}] ${formattedData}`;
      })
      .join('\n\n');

    console.log(`Found ${searchResults.length} search results`);
    console.log('Context preview:', context.substring(0, 200));

    // Step 4: Build conversation history
    let conversationHistory: any[] = [];
    if (conversationId) {
      const historyResult = await query(
        `SELECT role, content
         FROM chat_messages
         WHERE session_id = $1
         ORDER BY created_at ASC
         LIMIT 10`,
        [conversationId]
      );
      conversationHistory = historyResult.rows.map(row => ({
        role: row.role,
        content: row.content,
      }));
    }

    // Step 5: Create system prompt with context and query understanding
    const queryUnderstanding = parsedQuery.filters.minSquareFeet || parsedQuery.filters.maxSquareFeet || parsedQuery.filters.city
      ? `\n\nQUERY UNDERSTANDING:\n- Looking for: ${parsedQuery.filters.minSquareFeet ? `${parsedQuery.filters.minSquareFeet.toLocaleString()}-${parsedQuery.filters.maxSquareFeet?.toLocaleString()} sq ft` : 'office space'}${parsedQuery.filters.city ? ` in ${parsedQuery.filters.city}` : ''}${parsedQuery.filters.workspaceType ? ` (${parsedQuery.filters.workspaceType})` : ''}${parsedQuery.filters.isAvailable ? ' (available now)' : ''}`
      : '';

    const systemPrompt = `You are a helpful commercial real estate assistant for Irvine Company Office properties.
Your role is to help users find office spaces, answer questions about properties, and provide information about available suites.${queryUnderstanding}

${searchResults.length > 0 ? `AVAILABLE PROPERTIES MATCHING YOUR SEARCH:\n${context}\n\nIMPORTANT: You MUST present these specific properties to the user. List each suite with its details.` : 'No specific properties found matching this exact query, but I can provide general information about Irvine Company Office properties.'}

Guidelines:
- When properties are found, ALWAYS list them with specific details (suite numbers, sizes, buildings)
- Be enthusiastic about showing available options
- Format numbers clearly (e.g., "5,000 sq ft" not "5000 sqft")
- If discussing pricing, note that rates may vary and users should contact for current pricing
- Suggest scheduling a tour to see the properties

Remember: If properties are listed above, you MUST mention them specifically. Do not be vague.`;

    const messages = [
      { role: 'system' as const, content: systemPrompt },
      ...conversationHistory,
      { role: 'user' as const, content: message },
    ];

    // Step 6: Extract suite data from search results for property cards
    const suiteData = searchResults
      .filter(r => r.entityType === 'suite' && r.data)
      .map(r => r.data);

    // Step 7: Generate response
    if (stream) {
      // Streaming response
      const streamResponse = await openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages,
        temperature: 0.7,
        max_tokens: 1000,
        stream: true,
      });

      // Create a readable stream
      const encoder = new TextEncoder();
      const customStream = new ReadableStream({
        async start(controller) {
          try {
            let fullResponse = '';

            for await (const chunk of streamResponse) {
              const content = chunk.choices[0]?.delta?.content || '';
              if (content) {
                fullResponse += content;
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
                );
              }
            }

            // Send suite data after streaming text completes
            if (suiteData.length > 0) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ suites: suiteData })}\n\n`)
              );
            }

            // Save conversation after streaming completes
            if (conversationId) {
              await query(
                `INSERT INTO chat_messages (session_id, role, content)
                 VALUES ($1, $2, $3), ($1, $4, $5)`,
                [conversationId, 'user', message, 'assistant', fullResponse]
              );
            }

            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          } catch (error) {
            controller.error(error);
          }
        },
      });

      return new Response(customStream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        },
      });
    } else {
      // Non-streaming response
      const completion = await openai.chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages,
        temperature: 0.7,
        max_tokens: 1000,
      });

      const assistantMessage = completion.choices[0].message.content;

      // Save conversation
      if (conversationId) {
        await query(
          `INSERT INTO chat_messages (session_id, role, content)
           VALUES ($1, $2, $3), ($1, $4, $5)`,
          [conversationId, 'user', message, 'assistant', assistantMessage]
        );
      }

      return new Response(
        JSON.stringify({
          message: assistantMessage,
          sources: searchResults.map(r => ({
            entityType: r.entityType,
            entityId: r.entityId,
            similarity: r.similarity,
          })),
        }),
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  } catch (error) {
    console.error('Chat error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to process chat message',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
}
