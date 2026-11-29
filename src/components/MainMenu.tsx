import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GameMode, MatchPlayMode, TeamData } from '../types/game';
import { getCustomClub, INITIAL_TEAMS } from '../data/teamsData';
import { getCardTier, getCoaches, getCoins } from '../data/clubEconomy';
import { buildStadium } from '../game/stadiumBuilder';
import {
  Coins,
  Crosshair,
  Monitor,
  Palette,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Trophy,
  User,
  Users,
  Wifi,
  Zap,
  ChevronDown,
  Dumbbell,
  Wrench,
} from 'lucide-react';

interface MainMenuProps {
  userTeam: TeamData;
  opponentTeam: TeamData;
  playMode: MatchPlayMode;
  onChangePlayMode: (m: MatchPlayMode) => void;
  onSelectUserTeam: (team: TeamData) => void;
  onSelectOpponent: (team: TeamData) => void;
  onStartMode: (mode: GameMode) => void;
  onOpenTeamManagement: () => void;
  onOpenTransferMarket: () => void;
  onOpenCustomClub: () => void;
  onOpenSettings: () => void;
  onOpenFriendMatch: () => void;
  onOpenTournament: () => void;
}

function KitJerseySvg({ team }: { team: TeamData }) {
  const uid = `kit_${team.id}_${team.pattern}`;
  return (
    <svg viewBox="0 0 80 84" className="w-16 h-16 drop-shadow-[0_6px_12px_rgba(0,0,0,0.55)]">
      <defs>
        <clipPath id={uid}>
          <path d="M24 10 L32 14 C36 16, 44 16, 48 14 L56 10 L74 22 L66 38 L58 34 L58 76 L22 76 L22 34 L14 38 L6 22 Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${uid})`}>
        <rect x="0" y="0" width="80" height="84" fill={team.primaryColor} />
        {team.pattern === 'stripes' && (
          <>
            <rect x="18" y="0" width="9" height="84" fill={team.secondaryColor} />
            <rect x="35.5" y="0" width="9" height="84" fill={team.secondaryColor} />
            <rect x="53" y="0" width="9" height="84" fill={team.secondaryColor} />
          </>
        )}
        {team.pattern === 'hoops' && (
          <>
            <rect x="0" y="18" width="80" height="10" fill={team.secondaryColor} />
            <rect x="0" y="38" width="80" height="10" fill={team.secondaryColor} />
            <rect x="0" y="58" width="80" height="10" fill={team.secondaryColor} />
          </>
        )}
        {team.pattern === 'sash' && (
          <polygon points="10,0 26,0 70,84 54,84" fill={team.secondaryColor} />
        )}
      </g>
      <path
        d="M24 10 L32 14 C36 16, 44 16, 48 14 L56 10 L74 22 L66 38 L58 34 L58 76 L22 76 L22 34 L14 38 L6 22 Z"
        fill="none"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="2.2"
      />
      <text
        x="40"
        y="52"
        textAnchor="middle"
        fontSize="14"
        fontWeight="900"
        fill={team.primaryColor.toLowerCase() === '#f8fafc' || team.primaryColor.toLowerCase() === '#ffffff' ? '#0f172a' : '#ffffff'}
        fontFamily="Barlow Condensed, sans-serif"
      >
        {team.shortName}
      </text>
    </svg>
  );
}

export const MainMenu: React.FC<MainMenuProps> = ({
  userTeam,
  opponentTeam,
  playMode,
  onChangePlayMode,
  onSelectUserTeam,
  onSelectOpponent,
  onStartMode,
  onOpenTeamManagement,
  onOpenTransferMarket,
  onOpenCustomClub,
  onOpenSettings,
  onOpenFriendMatch,
  onOpenTournament,
}) => {
  const bgRef = useRef<HTMLDivElement | null>(null);
  const [showTeamPicker, setShowTeamPicker] = useState(false);
  const coins = getCoins();
  const coaches = getCoaches();
  const customClub = getCustomClub();

  const teamOvr = Math.round(
    userTeam.players.slice(0, 11).reduce((s, p) => s + p.rating, 0) /
      Math.max(1, Math.min(11, userTeam.players.length))
  );
  const oppOvr = Math.round(
    opponentTeam.players.slice(0, 11).reduce((s, p) => s + p.rating, 0) /
      Math.max(1, Math.min(11, opponentTeam.players.length))
  );
  const ovrTier = getCardTier(teamOvr);

  const availableUserTeams = customClub
    ? [customClub, ...INITIAL_TEAMS.filter(t => t.id !== customClub.id)]
    : INITIAL_TEAMS;

  // Bright, crisp live 3D Stadium Flyover Backdrop
  useEffect(() => {
    const el = bgRef.current;
    if (!el) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a192f);
    scene.fog = new THREE.FogExp2(0x0a192f, 0.0026);

    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(46, w / h, 1, 420);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdbeafe, 0x166534, 1.15));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.95);
    sun.position.set(32, 52, 26);
    scene.add(sun);

    const stadium = buildStadium(userTeam.primaryColor, userTeam.secondaryColor);
    scene.add(stadium.group);

    let raf = 0;
    const t0 = performance.now();
    const animate = (now: number) => {
      raf = requestAnimationFrame(animate);
      const t = (now - t0) / 1000;
      camera.position.set(Math.cos(t * 0.13) * 56, 22 + Math.sin(t * 0.22) * 3.5, Math.sin(t * 0.13) * 42);
      camera.lookAt(0, 1.2, 0);
      stadium.updateCrowd(t, 0.28);
      stadium.updateAdBoards(t);
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(animate);

    const onResize = () => {
      const nw = el.clientWidth || window.innerWidth;
      const nh = el.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [userTeam.primaryColor, userTeam.secondaryColor]);

  return (
    <div className="relative min-h-screen w-full flex flex-col justify-between bg-slate-950 text-slate-100">
      {/* Crisp Live 3D Stadium Background */}
      <div ref={bgRef} className="fixed inset-0 z-0" />
      <div className="fixed inset-0 z-0 bg-gradient-to-b from-slate-950/65 via-slate-950/20 to-slate-950/80 pointer-events-none" />

      {/* Top Classic DLS Header Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-4 px-5 sm:px-8 py-3.5 bg-slate-950/75 border-b border-white/10 backdrop-blur-md">
        <div className="flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-lg border border-white/40 flex items-center justify-center font-athletic font-black text-base shadow-lg"
            style={{ backgroundColor: userTeam.primaryColor, color: userTeam.secondaryColor }}
          >
            {userTeam.shortName}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-athletic text-2xl sm:text-3xl font-black uppercase tracking-wider text-white leading-none">
                Dream League 3D
              </h1>
              <span className="text-xs font-mono-numbers font-bold text-amber-300">
                {teamOvr} OVR
              </span>
            </div>
            <p className="text-xs text-slate-300 font-medium">
              {userTeam.name} · {userTeam.stadiumName}
            </p>
          </div>
        </div>

        {/* Clean Unboxed Economy Metrics + Settings Button */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-4 text-xs font-mono-numbers font-bold">
            <span className="flex items-center gap-1.5 text-emerald-300" title="Fitsec Murabbiylar">
              <Dumbbell className="w-3.5 h-3.5" />
              Fitsec: {coaches.fitsec}
            </span>
            <span className="flex items-center gap-1.5 text-sky-300" title="Technacol Murabbiylar">
              <Wrench className="w-3.5 h-3.5" />
              Technacol: {coaches.technacol}
            </span>
            <span className="flex items-center gap-1.5 text-amber-300 text-sm font-black" title="Klub Tangalari">
              <Coins className="w-4 h-4 text-amber-400" />
              {coins.toLocaleString()}
            </span>
          </div>

          <button
            onClick={onOpenSettings}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-xs font-bold text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 text-sky-400" />
            <span>Sozlamalar</span>
          </button>
        </div>
      </header>

      {/* Main Center Stage — Classic DLS Match Card + Action Tiles */}
      <main className="relative z-10 max-w-6xl w-full mx-auto px-4 sm:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center my-auto">
        {/* LEFT (5 cols): Featured Next Matchup + Kit Jerseys + Kick Off */}
        <section className="lg:col-span-5 rounded-2xl bg-slate-950/80 border border-white/15 backdrop-blur-md shadow-2xl p-5 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <h2 className="font-athletic text-xl font-black uppercase tracking-wider text-white">
              Navbatdagi Uchrashuv
            </h2>
            {/* 1P / 2P Toggle */}
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
              <button
                onClick={() => onChangePlayMode('1p')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  playMode === '1p' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-3 h-3" />
                <span>1 Kishi</span>
              </button>
              <button
                onClick={() => onChangePlayMode('2p')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  playMode === '2p' ? 'bg-rose-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Monitor className="w-3 h-3" />
                <span>2 Kishi</span>
              </button>
            </div>
          </div>

          {/* Home vs Away Kit Jerseys */}
          <div className="grid grid-cols-11 items-center gap-2 py-3 border-y border-white/10">
            <div className="col-span-5 flex flex-col items-center text-center gap-1.5">
              <KitJerseySvg team={userTeam} />
              <div className="font-athletic text-lg font-black uppercase text-white leading-tight truncate max-w-full">
                {userTeam.name}
              </div>
              <div className="text-[11px] text-slate-400 font-mono-numbers font-bold">
                {userTeam.formation} · <span className={ovrTier.subText}>{teamOvr} OVR</span>
              </div>
              <button
                onClick={() => setShowTeamPicker(prev => !prev)}
                className="mt-1 flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 border border-white/15 text-[11px] font-bold text-sky-300 whitespace-nowrap"
              >
                <Shield className="w-3 h-3" />
                <span>Jamoa Tanlash</span>
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>

            <div className="col-span-1 flex flex-col items-center justify-center">
              <span className="font-athletic text-2xl font-black text-amber-400">VS</span>
            </div>

            <div className="col-span-5 flex flex-col items-center text-center gap-1.5">
              <KitJerseySvg team={opponentTeam} />
              <div className="font-athletic text-lg font-black uppercase text-white leading-tight truncate max-w-full">
                {opponentTeam.name}
              </div>
              <div className="text-[11px] text-slate-400 font-mono-numbers font-bold">
                {opponentTeam.formation} · {oppOvr} OVR
              </div>
              <select
                value={opponentTeam.id}
                onChange={e => {
                  const found = INITIAL_TEAMS.find(t => t.id === e.target.value);
                  if (found) onSelectOpponent(found);
                }}
                aria-label="Raqib jamoani tanlash"
                className="mt-1 w-full max-w-[140px] px-2 py-1 rounded-md bg-slate-900 border border-white/15 text-[11px] font-bold text-slate-200 focus:outline-none focus:border-sky-500"
              >
                {INITIAL_TEAMS.map(t => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expandable User Club Selector */}
          {showTeamPicker && (
            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 rounded-xl bg-slate-900/95 border border-white/10">
              {availableUserTeams.map(t => (
                <button
                  key={t.id}
                  onClick={() => {
                    onSelectUserTeam(JSON.parse(JSON.stringify(t)));
                    setShowTeamPicker(false);
                  }}
                  className={`px-2.5 py-2 rounded-lg text-left text-xs font-bold flex items-center gap-2 transition-colors ${
                    t.id === userTeam.id
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-950/70 hover:bg-slate-800 text-slate-200'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                    style={{ backgroundColor: t.primaryColor }}
                  />
                  <span className="truncate">{t.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* Hero KICK OFF Button */}
          <button
            onClick={() => onStartMode('quick')}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-athletic text-2xl font-black uppercase tracking-wider flex items-center justify-center gap-2.5 shadow-[0_10px_30px_rgba(16,185,129,0.35)] active:scale-99 transition-all whitespace-nowrap shrink-0"
          >
            <Play className="w-6 h-6 fill-current" />
            <span>O&apos;yinni Boshlash (Kick Off)</span>
          </button>
        </section>

        {/* RIGHT (7 cols): Classic DLS 2x4 Tile Grid */}
        <section className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          <button
            onClick={onOpenTeamManagement}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-sky-400/35 hover:border-sky-400 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <Users className="w-7 h-7 text-sky-400" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Tarkib &amp; Kuchaytirish
              </div>
              <div className="text-xs text-slate-400">
                Ismlar, Taktika, Fitsec &amp; Technacol
              </div>
            </div>
          </button>

          <button
            onClick={onOpenTransferMarket}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-amber-400/35 hover:border-amber-400 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <ShoppingBag className="w-7 h-7 text-amber-400" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Transfer Bozori
              </div>
              <div className="text-xs text-slate-400">
                90+ Ful · 80+ Sariq · &lt;80 Ko&apos;k kartalar
              </div>
            </div>
          </button>

          <button
            onClick={onOpenTournament}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/15 hover:border-amber-300 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <Trophy className="w-7 h-7 text-amber-300" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Turnir Kubogi
              </div>
              <div className="text-xs text-slate-400">
                8 jamoali chempionat kubogi
              </div>
            </div>
          </button>

          <button
            onClick={onOpenFriendMatch}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/15 hover:border-emerald-400 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <Wifi className="w-7 h-7 text-emerald-400" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Do&apos;stlar (Onlayn)
              </div>
              <div className="text-xs text-slate-400">
                Kod orqali masofadan o&apos;ynash
              </div>
            </div>
          </button>

          <button
            onClick={() => onStartMode('penalty')}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/15 hover:border-rose-400 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <Crosshair className="w-7 h-7 text-rose-400" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Penaltilar
              </div>
              <div className="text-xs text-slate-400">
                5 martalik penalti seriyasi
              </div>
            </div>
          </button>

          <button
            onClick={() => onStartMode('training')}
            className="p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/15 hover:border-sky-300 backdrop-blur-md flex flex-col justify-between gap-3 text-left transition-all shadow-xl min-h-[126px]"
          >
            <Zap className="w-7 h-7 text-sky-300" />
            <div>
              <div className="font-athletic text-xl font-black uppercase text-white">
                Mashg&apos;ulot
              </div>
              <div className="text-xs text-slate-400">
                Erkin zarba va dribling mashqi
              </div>
            </div>
          </button>

          <button
            onClick={onOpenCustomClub}
            className="sm:col-span-3 p-4 rounded-2xl bg-slate-950/80 hover:bg-slate-900/95 border border-white/15 hover:border-white/40 backdrop-blur-md flex items-center justify-between gap-4 text-left transition-all shadow-xl"
          >
            <div className="flex items-center gap-3.5">
              <Palette className="w-6 h-6 text-indigo-300 shrink-0" />
              <div>
                <div className="font-athletic text-xl font-black uppercase text-white">
                  Klub &amp; Forma Dizayni
                </div>
                <div className="text-xs text-slate-400">
                  Klub nomi, stadion nomi va libos ranglarini sozlash
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-sky-300 whitespace-nowrap shrink-0">
              Tahrirlash →
            </span>
          </button>
        </section>
      </main>

      {/* Quiet Controls Footer */}
      <footer className="relative z-10 px-6 py-3 bg-slate-950/75 border-t border-white/10 text-center text-xs text-slate-400">
        WASD / Strelka: Harakat · SHIFT: Yugurish · X: Pas · SPACE: Zarba · Q: Uzun pas · C: Podkat · TAB: O&apos;yinchi almashtirish
      </footer>
    </div>
  );
};
