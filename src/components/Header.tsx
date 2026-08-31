import { ShieldCheck } from 'lucide-react';

export function Header() {
  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-blue-600 shadow-lg shadow-blue-900/30">
            <ShieldCheck className="h-6 w-6 text-white" strokeWidth={2.2} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
              DocuVerify <span className="text-teal-400">AI</span>
            </h1>
            <p className="text-xs text-slate-400 sm:text-sm">
              AI-Powered Identity Document Verification
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300 sm:self-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
          Demo Mode — For Educational/Hackathon Purposes Only
        </div>
      </div>
    </header>
  );
}
