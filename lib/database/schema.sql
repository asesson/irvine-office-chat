-- Irvine Office Chat Database Schema
-- PostgreSQL with pgvector extension for semantic search

-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Markets table (top-level geographic areas)
CREATE TABLE IF NOT EXISTS markets (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    slug VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Sub-markets table (geographic subdivisions within markets)
CREATE TABLE IF NOT EXISTS sub_markets (
    id SERIAL PRIMARY KEY,
    market_id INTEGER NOT NULL REFERENCES markets(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(market_id, slug)
);

-- Communities table (property communities within sub-markets)
CREATE TABLE IF NOT EXISTS communities (
    id SERIAL PRIMARY KEY,
    sub_market_id INTEGER NOT NULL REFERENCES sub_markets(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    description TEXT,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(2),
    zip_code VARCHAR(10),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    amenities JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(sub_market_id, slug)
);

-- Buildings table (physical buildings within communities)
CREATE TABLE IF NOT EXISTS buildings (
    id SERIAL PRIMARY KEY,
    community_id INTEGER NOT NULL REFERENCES communities(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL,
    building_number VARCHAR(50),
    address TEXT,
    total_floors INTEGER,
    year_built INTEGER,
    building_class VARCHAR(10),
    parking_ratio DECIMAL(5, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(community_id, slug)
);

-- Suites table (individual office suites/spaces)
CREATE TABLE IF NOT EXISTS suites (
    id SERIAL PRIMARY KEY,
    building_id INTEGER NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    suite_number VARCHAR(50) NOT NULL,
    square_footage INTEGER NOT NULL,
    floor_number INTEGER,
    availability_date DATE,
    workspace_type VARCHAR(50), -- 'office', 'lab', 'creative', 'flex'
    layout_type VARCHAR(50), -- 'open', 'private', 'mixed'
    is_available BOOLEAN DEFAULT true,
    rental_rate DECIMAL(10, 2),
    lease_type VARCHAR(50), -- 'full-service', 'modified-gross', 'triple-net'
    features JSONB,
    description TEXT,
    source_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(building_id, suite_number)
);

-- Images table (photos and floor plans)
CREATE TABLE IF NOT EXISTS images (
    id SERIAL PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL, -- 'suite', 'building', 'community'
    entity_id INTEGER NOT NULL,
    image_type VARCHAR(50) NOT NULL, -- 'floor_plan', 'exterior', 'interior', 'amenity'
    url TEXT NOT NULL,
    alt_text TEXT,
    caption TEXT,
    display_order INTEGER DEFAULT 0,
    width INTEGER,
    height INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index for entity lookups
CREATE INDEX IF NOT EXISTS idx_images_entity ON images(entity_type, entity_id);

-- Content chunks table (for semantic search with vector embeddings)
CREATE TABLE IF NOT EXISTS content_chunks (
    id SERIAL PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL, -- 'suite', 'building', 'community', 'market', 'sub_market'
    entity_id INTEGER NOT NULL,
    content_type VARCHAR(50) NOT NULL, -- 'description', 'amenities', 'features', 'location'
    text_content TEXT NOT NULL,
    embedding vector(1536), -- OpenAI text-embedding-3-small dimensions
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index for entity lookups
CREATE INDEX IF NOT EXISTS idx_content_chunks_entity ON content_chunks(entity_type, entity_id);

-- Chat sessions table (conversation tracking)
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_identifier VARCHAR(255), -- IP address, user ID, or anonymous identifier
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    session_metadata JSONB,
    message_count INTEGER DEFAULT 0
);

-- Chat messages table (individual messages in conversations)
CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL, -- 'user', 'assistant', 'system'
    content TEXT NOT NULL,
    query_metadata JSONB, -- extracted filters, SF range, location, etc.
    result_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create index for session lookups
CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at);

-- Events table (analytics tracking)
CREATE TABLE IF NOT EXISTS events (
    id SERIAL PRIMARY KEY,
    session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL, -- 'query', 'result_view', 'cta_click', 'form_open', 'contact_submit'
    event_data JSONB NOT NULL,
    suite_id INTEGER REFERENCES suites(id) ON DELETE SET NULL,
    user_identifier VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_events_type ON events(event_type, created_at);
CREATE INDEX IF NOT EXISTS idx_events_session ON events(session_id, created_at);

-- Contact submissions table (lead tracking)
CREATE TABLE IF NOT EXISTS contact_submissions (
    id SERIAL PRIMARY KEY,
    session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    suite_id INTEGER REFERENCES suites(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    company VARCHAR(255),
    message TEXT,
    form_context JSONB, -- pre-filled property info
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status VARCHAR(50) DEFAULT 'new' -- 'new', 'contacted', 'qualified', 'closed'
);

-- Create index for contact lookups
CREATE INDEX IF NOT EXISTS idx_contact_submissions_email ON contact_submissions(email, submitted_at);

-- Crawl metadata table (track crawling history)
CREATE TABLE IF NOT EXISTS crawl_metadata (
    id SERIAL PRIMARY KEY,
    crawl_type VARCHAR(50) NOT NULL, -- 'full', 'incremental', 'manual'
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) NOT NULL, -- 'running', 'completed', 'failed'
    pages_crawled INTEGER DEFAULT 0,
    pages_updated INTEGER DEFAULT 0,
    pages_failed INTEGER DEFAULT 0,
    error_log JSONB,
    triggered_by VARCHAR(100) -- 'cron', 'admin', 'system'
);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at columns
CREATE TRIGGER update_markets_updated_at BEFORE UPDATE ON markets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sub_markets_updated_at BEFORE UPDATE ON sub_markets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communities_updated_at BEFORE UPDATE ON communities
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_buildings_updated_at BEFORE UPDATE ON buildings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_suites_updated_at BEFORE UPDATE ON suites
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_content_chunks_updated_at BEFORE UPDATE ON content_chunks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Create trigger to update session last_activity_at
CREATE OR REPLACE FUNCTION update_session_activity()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE chat_sessions
    SET last_activity_at = CURRENT_TIMESTAMP,
        message_count = message_count + 1
    WHERE id = NEW.session_id;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_session_on_message AFTER INSERT ON chat_messages
    FOR EACH ROW EXECUTE FUNCTION update_session_activity();

-- Create composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_suites_availability ON suites(is_available, availability_date) WHERE is_available = true;
CREATE INDEX IF NOT EXISTS idx_suites_sf_range ON suites(square_footage) WHERE is_available = true;
CREATE INDEX IF NOT EXISTS idx_suites_workspace_type ON suites(workspace_type, is_available) WHERE is_available = true;
CREATE INDEX IF NOT EXISTS idx_suites_building ON suites(building_id, is_available);

-- Create GIN indexes for JSONB columns
CREATE INDEX IF NOT EXISTS idx_suites_features ON suites USING gin(features);
CREATE INDEX IF NOT EXISTS idx_communities_amenities ON communities USING gin(amenities);
CREATE INDEX IF NOT EXISTS idx_events_data ON events USING gin(event_data);

-- Comments for documentation
COMMENT ON TABLE markets IS 'Top-level geographic markets (e.g., Orange County, Los Angeles)';
COMMENT ON TABLE sub_markets IS 'Sub-markets within a geographic market (e.g., Irvine Spectrum, UTC)';
COMMENT ON TABLE communities IS 'Property communities or office parks';
COMMENT ON TABLE buildings IS 'Physical buildings within communities';
COMMENT ON TABLE suites IS 'Individual office suites or spaces available for lease';
COMMENT ON TABLE images IS 'Photos and floor plans for properties';
COMMENT ON TABLE content_chunks IS 'Text content with vector embeddings for semantic search';
COMMENT ON TABLE chat_sessions IS 'User chat sessions for conversation tracking';
COMMENT ON TABLE chat_messages IS 'Individual messages within chat sessions';
COMMENT ON TABLE events IS 'Analytics events for tracking user behavior';
COMMENT ON TABLE contact_submissions IS 'Lead capture form submissions';
COMMENT ON TABLE crawl_metadata IS 'Web crawling history and status tracking';
