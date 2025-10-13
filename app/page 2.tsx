import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-2xl mx-auto text-center px-6">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Irvine Office Chat
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          Find your perfect office space with AI-powered search
        </p>
        <Link
          href="/chat"
          className="inline-block px-8 py-4 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl"
        >
          Start Chatting →
        </Link>
        <div className="mt-12 grid grid-cols-3 gap-8 text-left">
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">🏢 Smart Search</h3>
            <p className="text-sm text-gray-600">Natural language queries for office spaces</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">⚡ Instant Results</h3>
            <p className="text-sm text-gray-600">AI-powered semantic search</p>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 mb-2">💬 Interactive</h3>
            <p className="text-sm text-gray-600">Chat-based interface with filters</p>
          </div>
        </div>
      </div>
    </div>
  );
}
