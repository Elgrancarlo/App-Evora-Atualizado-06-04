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
    <div className="fixed bottom-20 left-4 right-4 z-50 bg-[#1E1E1E] border border-white/10 rounded-2xl p-4 shadow-2xl">
      <div className="mb-3 flex items-center gap-3">
        <div className="text-2xl">📲</div>
        <div>
          <p className="text-sm font-semibold text-white">Adicione a Home Screen</p>
          <p className="text-xs text-[#B0B0B0]">Acesse o Coach AI como um app</p>
        </div>
      </div>
      <p className="mb-4 text-xs text-[#B0B0B0]">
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
        className="w-full rounded-xl bg-[#E8000D]/20 py-2 text-xs font-medium text-[#E8000D] hover:bg-[#E8000D]/30"
      >
        Entendido
      </button>
    </div>
  );
}
