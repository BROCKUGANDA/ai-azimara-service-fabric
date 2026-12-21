/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useWorkspace } from './context/WorkspaceContext';
import { useAdaptive } from './context/AdaptiveContext';
import { isProviderRole } from './domain/governance';
import { PublicSite } from './components/PublicSite';
import { ProviderShell } from './components/ProviderShell';
import { CustomerPortal } from './components/CustomerPortal';
import { CommandPalette, ToastStack } from './components/CommandPalette';
import { AdaptiveFabricDrawer } from './components/AdaptiveFabricDrawer';
import { AmbientLoomCanvas } from './components/AmbientLoomCanvas';
import { SignalLoomLogo } from './components/SignalLoomLogo';

export default function App() {
  const { ready, surface, consoleTheme, activeRole, isDemoSession } = useWorkspace();
  const { meta, ambientWebgl } = useAdaptive();

  const effectiveSurface =
    surface === 'provider' && !isProviderRole(activeRole) && !isDemoSession ? 'portal' : surface;
  const lightMode = effectiveSurface === 'portal' || (effectiveSurface === 'provider' && consoleTheme === 'light');
  const intensity =
    effectiveSurface === 'public'
      ? 1.0
      : effectiveSurface === 'portal'
        ? 0.24
        : consoleTheme === 'light'
          ? 0.24
          : meta.focusChrome
            ? 0.36
            : 0.62;

  return (
    <div className="relative min-h-screen">
      <AmbientLoomCanvas
        colorA={meta.webgl.colorA}
        colorB={meta.webgl.colorB}
        colorC={meta.webgl.colorC}
        speed={meta.webgl.speed}
        amplitude={meta.webgl.amplitude}
        nodeOpacity={meta.webgl.nodeOpacity}
        intensity={intensity}
        lightMode={lightMode}
        enabled={ambientWebgl}
      />

      {!ready ? (
        <div className="relative z-10 min-h-screen text-[#F0F5F3] flex flex-col items-center justify-center gap-4">
          <SignalLoomLogo variant="loading" tone="dark" size={40} />
          <p className="font-mono text-xs text-[#8BA4AA]">Initializing AI Azimara Service Fabric…</p>
        </div>
      ) : (
        <div className="relative z-10 min-h-screen">
          {effectiveSurface === 'public' && <PublicSite />}
          {effectiveSurface === 'provider' && <ProviderShell />}
          {effectiveSurface === 'portal' && <CustomerPortal />}
          <CommandPalette />
          <AdaptiveFabricDrawer />
          <ToastStack />
        </div>
      )}
    </div>
  );
}
