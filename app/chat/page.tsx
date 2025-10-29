'use client';

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Building, Users, Zap } from 'lucide-react';
import TypingIndicator from '@/components/chat/TypingIndicator';
import FilterChips, { FilterChip } from '@/components/chat/FilterChips';
import PropertyResultCard, { SuiteData } from '@/components/chat/PropertyResultCard';
import ContactForm, { ContactFormData, PropertyContext } from '@/components/chat/ContactForm';
import ScheduleTourModal, { TourFormData } from '@/components/chat/ScheduleTourModal';
import PropertyDetailsModal from '@/components/chat/PropertyDetailsModal';
import ImageGallery, { GalleryImage } from '@/components/chat/ImageGallery';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  suites?: SuiteData[];
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Contact form state
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [contactPropertyContext, setContactPropertyContext] = useState<PropertyContext | undefined>();

  // Schedule tour state
  const [scheduleTourOpen, setScheduleTourOpen] = useState(false);
  const [scheduleTourPropertyContext, setScheduleTourPropertyContext] = useState<PropertyContext | undefined>();

  // Property details modal state
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedSuite, setSelectedSuite] = useState<SuiteData | null>(null);

  // Image gallery state
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
  const [galleryInitialIndex, setGalleryInitialIndex] = useState(0);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Create conversation on mount
  useEffect(() => {
    createConversation();
  }, []);

  const createConversation = async () => {
    try {
      const response = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New Chat' }),
      });
      const data = await response.json();
      setConversationId(data.id);
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  // Handler for filter chip clicks
  const handleChipClick = (chip: FilterChip) => {
    setInput(chip.query);
  };

  // Handler for property card actions
  const handleViewDetails = (suiteId: number) => {
    // Find suite data from messages
    const suite = messages
      .flatMap(m => m.suites || [])
      .find(s => s.id === suiteId);

    if (suite) {
      setSelectedSuite(suite);
      setDetailsModalOpen(true);
    }
  };

  const handleScheduleTour = (suiteId: number) => {
    // Find suite data from messages
    const suite = messages
      .flatMap(m => m.suites || [])
      .find(s => s.id === suiteId);

    if (suite) {
      setScheduleTourPropertyContext({
        suiteId: suite.id,
        suiteNumber: suite.suite_number,
        buildingName: suite.building?.name,
        squareFootage: suite.square_footage,
      });
      setScheduleTourOpen(true);
    }
  };

  const handleContact = (suiteId: number) => {
    // Find suite data from messages
    const suite = messages
      .flatMap(m => m.suites || [])
      .find(s => s.id === suiteId);

    if (suite) {
      setContactPropertyContext({
        suiteId: suite.id,
        suiteNumber: suite.suite_number,
        buildingName: suite.building?.name,
        squareFootage: suite.square_footage,
      });
      setContactFormOpen(true);
    }
  };

  const handleViewGallery = (images: Array<{ url: string; alt_text: string }>, startIndex: number) => {
    setGalleryImages(images.map(img => ({
      url: img.url,
      alt: img.alt_text,
    })));
    setGalleryInitialIndex(startIndex);
    setGalleryOpen(true);
  };

  // Handler for contact form submission
  const handleContactSubmit = async (formData: ContactFormData) => {
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to submit contact form');
      }

      console.log('Contact form submitted successfully');
    } catch (error) {
      console.error('Error submitting contact form:', error);
      throw error;
    }
  };

  // Handler for tour scheduling submission
  const handleTourSubmit = async (formData: TourFormData) => {
    try {
      const response = await fetch('/api/schedule-tour', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error('Failed to schedule tour');
      }

      console.log('Tour scheduled successfully');
    } catch (error) {
      console.error('Error scheduling tour:', error);
      throw error;
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!input.trim() || loading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: input,
          conversationId,
          stream: true,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to send message');
      }

      // Handle streaming response
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let assistantMessage = '';
      let receivedSuites: SuiteData[] = [];

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') break;

              try {
                const parsed = JSON.parse(data);

                // Handle text content
                if (parsed.content) {
                  assistantMessage += parsed.content;
                  setMessages(prev => {
                    const newMessages = [...prev];
                    const lastMessage = newMessages[newMessages.length - 1];

                    if (lastMessage?.role === 'assistant') {
                      lastMessage.content = assistantMessage;
                      lastMessage.suites = receivedSuites;
                    } else {
                      newMessages.push({
                        role: 'assistant',
                        content: assistantMessage,
                        suites: receivedSuites
                      });
                    }

                    return newMessages;
                  });
                }

                // Handle suite data
                if (parsed.suites) {
                  receivedSuites = parsed.suites;
                  setMessages(prev => {
                    const newMessages = [...prev];
                    const lastMessage = newMessages[newMessages.length - 1];

                    if (lastMessage?.role === 'assistant') {
                      lastMessage.suites = receivedSuites;
                    }

                    return newMessages;
                  });
                }
              } catch (e) {
                // Ignore parse errors
              }
            }
          }
        }
      }
    } catch (error) {
      console.error('Error sending message:', error);
      setMessages(prev => [
        ...prev,
        { role: 'assistant', content: 'Sorry, an error occurred. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-screen ic-bg-light">
      {/* Header */}
      <div className="bg-white border-b-2 border-gray-200 px-8 py-6 relative">
        <Image
          src="/images/irvine-company-logo.svg"
          alt="Irvine Company"
          width={200}
          height={40}
          priority
        />
        <p className="text-[1.3rem] ic-text-gray mt-3">Ask me about available office spaces</p>
        {/* Subtle red accent stripe */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#da291c] to-transparent opacity-60"></div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="max-w-5xl mx-auto px-4">
            {/* Hero Section */}
            <div className="text-center mt-12 mb-16">
              <h1 className="text-[4rem] md:text-[5rem] mb-4 font-bold ic-text-dark leading-tight">
                Find Your Perfect Office Space
              </h1>
              <p className="text-[1.8rem] ic-text-gray max-w-3xl mx-auto leading-relaxed">
                Ask me anything about available office spaces, amenities, locations, and more. I'm here to help you discover your ideal workspace.
              </p>
            </div>

            {/* Example Query Cards */}
            <div className="mb-12">
              <h3 className="text-[1.4rem] font-semibold ic-text-dark mb-6">Popular Searches</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => handleChipClick({ id: 'example-1', label: '', query: 'Show me office spaces between 3000 and 5000 square feet in La Jolla' })}
                  className="ic-card text-left p-6 hover:shadow-lg transition-all duration-200 hover:border-black group"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-neutral-100 group-hover:bg-neutral-200 transition-colors">
                      <Building className="h-6 w-6 ic-text-dark" />
                    </div>
                    <div>
                      <h4 className="text-[1.6rem] font-semibold ic-text-dark mb-2">Office Spaces 3K-5K SF</h4>
                      <p className="text-[1.3rem] ic-text-gray">Browse medium-sized offices in La Jolla</p>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleChipClick({ id: 'example-2', label: '', query: 'What office spaces are available in UTC with open layouts?' })}
                  className="ic-card text-left p-6 hover:shadow-lg transition-all duration-200 hover:border-black group"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-neutral-100 group-hover:bg-neutral-200 transition-colors">
                      <Users className="h-6 w-6 ic-text-dark" />
                    </div>
                    <div>
                      <h4 className="text-[1.6rem] font-semibold ic-text-dark mb-2">Open Layout Offices</h4>
                      <p className="text-[1.3rem] ic-text-gray">Find collaborative workspaces in UTC</p>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleChipClick({ id: 'example-3', label: '', query: 'I need move-in ready office space available within 30 days' })}
                  className="ic-card text-left p-6 hover:shadow-lg transition-all duration-200 hover:border-black group"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-neutral-100 group-hover:bg-neutral-200 transition-colors">
                      <Zap className="h-6 w-6 ic-text-dark" />
                    </div>
                    <div>
                      <h4 className="text-[1.6rem] font-semibold ic-text-dark mb-2">Move-In Ready</h4>
                      <p className="text-[1.3rem] ic-text-gray">Spaces available for immediate occupancy</p>
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => handleChipClick({ id: 'example-4', label: '', query: 'Show me office buildings with parking and modern amenities' })}
                  className="ic-card text-left p-6 hover:shadow-lg transition-all duration-200 hover:border-black group"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-neutral-100 group-hover:bg-neutral-200 transition-colors">
                      <Building className="h-6 w-6 ic-text-dark" />
                    </div>
                    <div>
                      <h4 className="text-[1.6rem] font-semibold ic-text-dark mb-2">Premium Amenities</h4>
                      <p className="text-[1.3rem] ic-text-gray">Buildings with parking and modern features</p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Filter Chips */}
            <div className="mb-8">
              <h3 className="text-[1.4rem] font-semibold ic-text-dark mb-6">Quick Filters</h3>
              <FilterChips onChipClick={handleChipClick} showDefaults={true} />
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <div key={index} className="space-y-3">
            <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-3xl px-6 py-5 ${
                  message.role === 'user'
                    ? 'bg-[#da291c] text-white'
                    : 'ic-card ic-text-dark'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed text-[1.4rem]">{message.content}</div>
              </div>
            </div>

            {/* Property Cards - Only show for assistant messages with suites */}
            {message.role === 'assistant' && message.suites && message.suites.length > 0 && (
              <div className="max-w-4xl mx-auto grid gap-4 md:grid-cols-2">
                {message.suites.map((suite) => (
                  <PropertyResultCard
                    key={suite.id}
                    suite={suite}
                    onViewDetails={handleViewDetails}
                    onScheduleTour={handleScheduleTour}
                    onContact={handleContact}
                    onViewGallery={handleViewGallery}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

        {loading && messages[messages.length - 1]?.role === 'user' && (
          <TypingIndicator />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-200 px-8 py-6">
        <form onSubmit={sendMessage} className="max-w-4xl mx-auto">
          <div className="flex space-x-4">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about office spaces..."
              className="flex-1 px-5 py-4 text-[1.4rem] border border-gray-300 focus:outline-none focus:border-black transition-colors"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="ic-button ic-button-primary disabled:bg-gray-400 disabled:border-gray-400 disabled:cursor-not-allowed"
            >
              Send
            </button>
          </div>
        </form>
      </div>

      {/* Contact Form Modal */}
      <ContactForm
        isOpen={contactFormOpen}
        onClose={() => setContactFormOpen(false)}
        onSubmit={handleContactSubmit}
        propertyContext={contactPropertyContext}
      />

      {/* Schedule Tour Modal */}
      <ScheduleTourModal
        isOpen={scheduleTourOpen}
        onClose={() => setScheduleTourOpen(false)}
        onSubmit={handleTourSubmit}
        propertyContext={scheduleTourPropertyContext}
      />

      {/* Property Details Modal */}
      <PropertyDetailsModal
        isOpen={detailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        suite={selectedSuite}
        onScheduleTour={handleScheduleTour}
        onContact={handleContact}
      />

      {/* Image Gallery Modal */}
      <ImageGallery
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        images={galleryImages}
        initialIndex={galleryInitialIndex}
      />
    </div>
  );
}
