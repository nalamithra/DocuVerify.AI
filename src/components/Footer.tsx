interface FooterProps {
  phase: string;
}

export function Footer({ phase }: FooterProps) {
  return (
    <footer className="border-t border-slate-800 bg-slate-900">
      <div className="mx-auto max-w-6xl px-4 py-6 text-center text-sm text-slate-400 sm:px-6">
        <p>Built for Smart India Hackathon — DocuVerify AI Prototype</p>
        <p className="mt-1 text-xs text-slate-500">{phase}</p>
      </div>
    </footer>
  );
}
