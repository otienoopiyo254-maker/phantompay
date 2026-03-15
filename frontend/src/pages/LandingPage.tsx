import { Link } from 'react-router-dom';
import { Shield, Zap, Palette, BarChart3, CreditCard, Users } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-indigo-800 text-white">
      {/* Header */}
      <header className="px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="PhantomPay" className="h-10 w-10 rounded-full" />
          <span className="text-2xl font-bold">PhantomPay</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/login" className="px-4 py-2 text-sm font-medium hover:text-amber-400 transition">Login</Link>
          <Link to="/register" className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-lg transition">
            Get Started
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="px-6 py-20 max-w-7xl mx-auto text-center">
        <h1 className="text-5xl md:text-6xl font-extrabold leading-tight mb-6">
          Build Your Own<br />
          <span className="text-amber-400">Payment System</span>
        </h1>
        <p className="text-xl text-indigo-200 max-w-2xl mx-auto mb-10">
          White-label fintech platform. Launch your branded payment app in minutes.
          Your brand, your rules, our infrastructure.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link to="/register" className="px-8 py-4 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded-xl text-lg transition transform hover:scale-105">
            Start Free Trial
          </Link>
          <a href="#features" className="px-8 py-4 border-2 border-white/30 hover:border-white/60 rounded-xl text-lg font-semibold transition">
            See Features
          </a>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-6 py-20 max-w-7xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-12">Everything You Need</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { icon: Palette, title: 'Full Branding', desc: 'Customize colors, logos, and the entire look of your payment app to match your brand.' },
            { icon: CreditCard, title: 'Payment Processing', desc: 'Send, receive, deposit, and withdraw. Built-in fee engine with premium tier discounts.' },
            { icon: Users, title: 'User Management', desc: 'Manage your customers, KYC verification, and premium subscriptions from one dashboard.' },
            { icon: Shield, title: 'Secure by Default', desc: 'Server-side transaction validation, rate limiting, and audit logging out of the box.' },
            { icon: BarChart3, title: 'Revenue Analytics', desc: 'Track transaction volume, fees collected, and user growth in real-time.' },
            { icon: Zap, title: 'API Access', desc: 'Full REST API with API keys. Integrate payments into your existing systems.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 hover:bg-white/15 transition">
              <Icon className="h-10 w-10 text-amber-400 mb-4" />
              <h3 className="text-xl font-bold mb-2">{title}</h3>
              <p className="text-indigo-200">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="px-6 py-20 max-w-7xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-12">Simple Pricing</h2>
        <div className="grid md:grid-cols-3 gap-8">
          {[
            { plan: 'Starter', price: '$299', period: '/month', features: ['Up to 10K transactions', 'Basic branding', 'Email support', 'Standard API access'], cta: 'Start Free' },
            { plan: 'Pro', price: '$799', period: '/month', features: ['Up to 100K transactions', 'Full branding suite', 'Priority support', 'Advanced analytics', 'Webhooks'], cta: 'Go Pro', featured: true },
            { plan: 'Enterprise', price: 'Custom', period: '', features: ['Unlimited transactions', 'Custom everything', 'Dedicated support', 'SLA guarantee', 'On-premise option'], cta: 'Contact Us' },
          ].map(({ plan, price, period, features, cta, featured }) => (
            <div key={plan} className={`rounded-2xl p-8 ${featured ? 'bg-amber-500 text-black ring-4 ring-amber-300 scale-105' : 'bg-white/10 backdrop-blur-sm'}`}>
              <h3 className="text-xl font-bold mb-2">{plan}</h3>
              <div className="text-4xl font-extrabold mb-1">{price}<span className="text-lg font-normal">{period}</span></div>
              <ul className="mt-6 space-y-3 mb-8">
                {features.map(f => (
                  <li key={f} className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${featured ? 'bg-black' : 'bg-amber-400'}`} />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to="/register" className={`block text-center py-3 rounded-xl font-bold transition ${featured ? 'bg-black text-white hover:bg-gray-800' : 'bg-white/20 hover:bg-white/30'}`}>
                {cta}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-10 border-t border-white/10 text-center text-indigo-300">
        <div className="flex items-center justify-center gap-3 mb-4">
          <img src="/logo.png" alt="PhantomPay" className="h-8 w-8 rounded-full" />
          <span className="text-lg font-bold text-white">PhantomPay</span>
        </div>
        <p>White-label fintech infrastructure for modern businesses.</p>
      </footer>
    </div>
  );
}
