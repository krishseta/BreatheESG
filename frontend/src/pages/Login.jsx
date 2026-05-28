import { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { Database } from 'lucide-react';

export default function Login() {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(username, password);
    } catch (err) {
      setError('AUTH_FAILED: INVALID_CREDENTIALS');
    }
  };

  return (
    <div className="h-dvh flex items-center justify-center bg-zinc-950 overflow-hidden">
      <div className="w-full max-w-sm p-8 bg-zinc-950 border border-zinc-800">
        <div className="flex flex-col mb-8 border-b border-zinc-800 pb-6">
          <div className="flex items-center gap-3 mb-2">
            <Database className="w-6 h-6 text-zinc-100" />
            <h1 className="text-xl font-bold font-display text-zinc-100 uppercase tracking-widest">Breathe ESG</h1>
          </div>
          <p className="text-zinc-500 text-xs mono-data uppercase tracking-widest">System Access Terminal</p>
        </div>

        {error && (
          <div className="mb-6 p-3 bg-red-500/10 border border-red-500/50 text-red-500 text-xs mono-data font-bold tracking-widest">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Username / ID</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 px-4 py-3 text-sm focus:outline-none focus:border-zinc-500 transition-colors font-mono"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Security Key</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 text-zinc-100 px-4 py-3 text-sm focus:outline-none focus:border-zinc-500 transition-colors font-mono"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full bg-zinc-100 hover:bg-white text-zinc-950 font-bold py-4 uppercase tracking-widest text-sm transition-colors mt-2 flex justify-center items-center gap-2"
          >
            AUTHENTICATE
          </button>
        </form>
      </div>
    </div>
  );
}
