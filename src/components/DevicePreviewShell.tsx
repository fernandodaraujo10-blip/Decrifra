import React, { useEffect, useMemo, useState } from 'react';
import { Laptop, Maximize2, RotateCw, Smartphone, Tablet, X } from 'lucide-react';

export type DevicePresetId = 'poco-x4-pro' | 'iphone-16' | 'tab-s6' | 'desktop';

interface DevicePreset {
  id: DevicePresetId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  kind: 'phone' | 'tablet' | 'desktop';
  details: string;
  bezelClass: string;
  screenRadiusClass: string;
}

const DEVICE_PRESETS: DevicePreset[] = [
  {
    id: 'poco-x4-pro',
    label: 'Xiaomi Poco X4 Pro',
    shortLabel: 'Poco X4 Pro',
    width: 393,
    height: 873,
    kind: 'phone',
    details: '6.67" • 393×873 (1080×2400)',
    bezelClass: 'p-[10px] rounded-[34px] bg-[#171717] ring-1 ring-white/15',
    screenRadiusClass: 'rounded-[24px]',
  },
  {
    id: 'iphone-16',
    label: 'iPhone 16',
    shortLabel: 'iPhone 16',
    width: 393,
    height: 852,
    kind: 'phone',
    details: '6.1" • 393×852 (1179×2556)',
    bezelClass: 'p-[11px] rounded-[42px] bg-[#141416] ring-1 ring-white/15',
    screenRadiusClass: 'rounded-[31px]',
  },
  {
    id: 'tab-s6',
    label: 'Samsung Galaxy Tab S6',
    shortLabel: 'Tab S6',
    width: 800,
    height: 1280,
    kind: 'tablet',
    details: '10.5" • 800×1280 (1600×2560)',
    bezelClass: 'p-[14px] rounded-[24px] bg-[#1b1b1e] ring-1 ring-white/15',
    screenRadiusClass: 'rounded-[12px]',
  },
  {
    id: 'desktop',
    label: 'Desktop',
    shortLabel: 'Desktop',
    width: 1280,
    height: 800,
    kind: 'desktop',
    details: 'Tela Cheia Responsiva',
    bezelClass: '',
    screenRadiusClass: '',
  },
];

function resolveInitialPreset(): DevicePresetId {
  if (typeof window === 'undefined') return 'desktop';
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'mobile' || view === 'poco-x4-pro') return 'poco-x4-pro';
  if (view === 'iphone' || view === 'iphone-16') return 'iphone-16';
  if (view === 'tablet' || view === 'tab-s6') return 'tab-s6';
  if (view === 'desktop') return 'desktop';
  return 'desktop';
}

export function shouldEnableDevicePreview(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('deviceFrame') === '1') return false;
  if (window.self !== window.top) return false;

  const isLocalHost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  return isLocalHost || import.meta.env.DEV || params.has('view') || params.has('preview');
}

export const DevicePreviewShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePresetId, setActivePresetId] = useState<DevicePresetId>(resolveInitialPreset);
  const [isLandscape, setIsLandscape] = useState(false);
  const [fitToScreen, setFitToScreen] = useState(true);
  const [barDismissed, setBarDismissed] = useState(false);
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const handleResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const activePreset = useMemo(
    () => DEVICE_PRESETS.find((p) => p.id === activePresetId) ?? DEVICE_PRESETS[0],
    [activePresetId]
  );

  const selectPreset = (id: DevicePresetId) => {
    setActivePresetId(id);
    if (id === 'desktop') {
      setIsLandscape(false);
    }
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', id);
      window.history.replaceState(window.history.state || {}, '', url.toString());
    }
  };

  const frameSrc = useMemo(() => {
    if (typeof window === 'undefined') return '/?deviceFrame=1';
    const url = new URL(window.location.href);
    url.searchParams.delete('view');
    url.searchParams.delete('preview');
    url.searchParams.set('deviceFrame', '1');
    return `${url.pathname}?${url.searchParams.toString()}${url.hash}`;
  }, []);

  if (barDismissed) {
    return <>{children}</>;
  }

  const deviceWidth = isLandscape && activePreset.kind !== 'desktop' ? activePreset.height : activePreset.width;
  const deviceHeight = isLandscape && activePreset.kind !== 'desktop' ? activePreset.width : activePreset.height;

  const toolbarHeight = 52;
  const outerPadding = 36;
  const bezelAllowance = activePreset.kind === 'tablet' ? 28 : 22;

  const availableW = Math.max(240, viewport.width - outerPadding - bezelAllowance);
  const availableH = Math.max(240, viewport.height - toolbarHeight - outerPadding - bezelAllowance);

  const scale =
    activePreset.kind === 'desktop' || !fitToScreen
      ? 1
      : Math.min(1, availableW / deviceWidth, availableH / deviceHeight);

  const scaledOuterW = Math.round((deviceWidth + bezelAllowance) * scale);
  const scaledOuterH = Math.round((deviceHeight + bezelAllowance) * scale);

  const renderIcon = (kind: DevicePreset['kind']) => {
    if (kind === 'phone') return <Smartphone size={14} />;
    if (kind === 'tablet') return <Tablet size={14} />;
    return <Laptop size={14} />;
  };

  return (
    <div className="min-h-dvh w-full flex flex-col bg-[#1b1917] text-[#f5efe6]">
      <div
        className="sticky top-0 z-[3000] w-full border-b border-white/10 bg-[#141210]/95 backdrop-blur-md px-3 py-2 flex flex-wrap items-center justify-between gap-2"
        style={{ minHeight: `${toolbarHeight}px` }}
      >
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="hidden sm:inline-block text-[11px] uppercase tracking-wider font-semibold text-amber-400/90 mr-1.5">
            Tela:
          </span>
          {DEVICE_PRESETS.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => selectPreset(preset.id)}
                title={preset.details}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-500 text-[#1b1610] shadow-sm font-semibold'
                    : 'bg-white/5 text-[#e6ddd0] hover:bg-white/10 border border-white/10'
                }`}
              >
                {renderIcon(preset.kind)}
                <span>{preset.shortLabel}</span>
                {preset.kind !== 'desktop' && (
                  <span className={`hidden md:inline text-[10px] ${isActive ? 'text-[#1b1610]/75' : 'text-white/45'}`}>
                    {preset.width}×{preset.height}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {activePreset.kind !== 'desktop' && (
            <>
              <span className="hidden lg:inline text-[11px] text-white/60 mr-1">
                {activePreset.label} • {deviceWidth}×{deviceHeight} ({Math.round(scale * 100)}%)
              </span>
              <button
                type="button"
                onClick={() => setIsLandscape((prev) => !prev)}
                title={isLandscape ? 'Voltar para retrato' : 'Girar para paisagem'}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                  isLandscape
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                    : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                }`}
              >
                <RotateCw size={13} />
                <span className="hidden sm:inline">{isLandscape ? 'Paisagem' : 'Retrato'}</span>
              </button>
              <button
                type="button"
                onClick={() => setFitToScreen((prev) => !prev)}
                title={fitToScreen ? 'Mostrar em tamanho 100% real' : 'Ajustar à janela'}
                className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs border transition-colors cursor-pointer ${
                  fitToScreen
                    ? 'bg-white/10 border-white/20 text-white'
                    : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                }`}
              >
                <Maximize2 size={13} />
                <span className="hidden sm:inline">{fitToScreen ? 'Ajustado' : '100%'}</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setBarDismissed(true)}
            title="Ocultar barra de telas"
            className="inline-flex items-center justify-center p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {activePreset.kind === 'desktop' ? (
        <div className="flex-1 w-full bg-[#EDE7DF] text-[#2B231C] relative [transform:translateZ(0)]">
          {children}
        </div>
      ) : (
        <div className="flex-1 w-full overflow-auto flex items-center justify-center p-4 bg-[radial-gradient(circle_at_top,_#2c2722,_#161412_70%)]">
          <div
            style={{
              width: `${scaledOuterW}px`,
              height: `${scaledOuterH}px`,
            }}
            className="relative flex items-center justify-center shrink-0"
          >
            <div
              style={{
                width: `${deviceWidth + bezelAllowance}px`,
                height: `${deviceHeight + bezelAllowance}px`,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
              }}
              className={`${activePreset.bezelClass} shadow-[0_25px_70px_rgba(0,0,0,0.65)] flex items-center justify-center relative`}
            >
              {activePreset.kind === 'phone' && !isLandscape && (
                <div className="pointer-events-none absolute top-[18px] left-1/2 -translate-x-1/2 z-20 flex items-center justify-center">
                  {activePreset.id === 'iphone-16' ? (
                    <div className="w-[84px] h-[22px] rounded-full bg-black border border-white/10" />
                  ) : (
                    <div className="w-[12px] h-[12px] rounded-full bg-black border border-white/15" />
                  )}
                </div>
              )}
              <iframe
                key={activePreset.id}
                src={frameSrc}
                title={`Preview ${activePreset.label}`}
                style={{
                  width: `${deviceWidth}px`,
                  height: `${deviceHeight}px`,
                }}
                className={`border-0 bg-[#EDE7DF] ${activePreset.screenRadiusClass} block`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
