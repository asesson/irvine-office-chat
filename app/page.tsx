import Link from 'next/link';
import Image from 'next/image';

export default function Home() {
  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-5">
          <Image
            src="/images/irvine-company-logo.svg"
            alt="Irvine Company"
            width={200}
            height={40}
            priority
          />
        </div>
      </header>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-3xl">
          <h2 className="text-5xl font-medium text-black mb-6 leading-tight">
            Find Your Perfect Office Space
          </h2>
          <p className="text-xl text-neutral-700 mb-10 leading-relaxed">
            Discover premium office spaces in Irvine Company properties with AI-powered search
          </p>
          <Link
            href="/chat"
            className="inline-block px-8 py-4 bg-red-600 text-white font-medium uppercase tracking-wide hover:bg-red-700 transition-colors"
          >
            Start Your Search
          </Link>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
          <div>
            <div className="text-4xl mb-4">🏢</div>
            <h3 className="text-lg font-medium text-black mb-3 uppercase tracking-wide">Smart Search</h3>
            <p className="text-neutral-600 leading-relaxed">Natural language queries for office spaces</p>
          </div>
          <div>
            <div className="text-4xl mb-4">⚡</div>
            <h3 className="text-lg font-medium text-black mb-3 uppercase tracking-wide">Instant Results</h3>
            <p className="text-neutral-600 leading-relaxed">AI-powered semantic search</p>
          </div>
          <div>
            <div className="text-4xl mb-4">💬</div>
            <h3 className="text-lg font-medium text-black mb-3 uppercase tracking-wide">Interactive</h3>
            <p className="text-neutral-600 leading-relaxed">Chat-based interface with filters</p>
          </div>
        </div>
      </div>
    </div>
  );
}
