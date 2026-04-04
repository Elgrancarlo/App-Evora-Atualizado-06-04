'use client';
import { useEffect, useState } from 'react';

interface WindowWithMSStream extends Window {
  MSStream?: unknown;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export function InstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as WindowWithMSStream).MSStream;
    const isInStandalone = (window.navigator as NavigatorWithStandalone).standalone === true;
    const dismissed = localStorage.getItem('install_prompt_dismissed');

    if (isIOS && !isInStandalone && !dismissed) {
      const timer = setTimeout(() => setShowPrompt(true), 6000);
      return () => clearTimeout(timer);
    }
  }, []);

  const dismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('install_prompt_dismissed', '1');
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 rounded-2xl border border-[#1086ad]/40 bg-[#0a1e3d] p-4 shadow-2xl">
      <div className="mb-3 flex items-center gap-3">
        <div className="text-2xl">📲</div>
        <div>
          <p className="text-sm font-semibold text-white">Adicione a Home Screen</p>
          <p className="text-xs text-[#7f8baf]">Acesse o Coach AI como um app</p>
        </div>
      </div>
      <p className="mb-4 text-xs text-[#9ba3c0]">
        Toque em{' '}
        <span className="inline-block rounded bg-white/10 px-1.5 py-0.5 font-medium text-white">
          Compartilhar
        </span>{' '}
        e depois em{' '}
        <span className="inline-block rounded bg-white/10 px-1.5 py-0.5 font-medium text-white">
          Adicionar a Home Screen
        </span>
      </p>
      <button
        onClick={dismiss}
        className="w-full rounded-xl bg-[#1086ad]/20 py-2 text-xs font-medium text-[#1086ad] hover:bg-[#1086ad]/30"
      >
        Entendido
      </button>
    </div>
  );
}
