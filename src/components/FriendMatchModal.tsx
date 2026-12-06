import React, { useEffect, useState } from 'react';
import { TeamData } from '../types/game';
import {
  addOrUpdateSavedFriend,
  FLAG_OPTIONS,
  getMyAccountName,
  getMyFlag,
  getSavedFriends,
  onlineMatchClient,
  removeSavedFriend,
  SavedFriend,
  saveMyAccountName,
  saveMyFlag,
} from '../network/onlineMatchClient';
import { Check, Copy, Play, Search, Trash2, UserPlus, Wifi, X } from 'lucide-react';

interface FriendMatchModalProps {
  userTeam: TeamData;
  onStartOnlineMatch: (role: 'host' | 'guest', opponentTeam: TeamData) => void;
  onClose: () => void;
}

function FlagSvg({ code }: { code: string }) {
  switch (code) {
    case 'UZ':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="8" fill="#0099b5" />
          <rect y="8" width="36" height="1" fill="#ce1126" />
          <rect y="9" width="36" height="6" fill="#ffffff" />
          <rect y="15" width="36" height="1" fill="#ce1126" />
          <rect y="16" width="36" height="8" fill="#1eb53a" />
          <circle cx="6.5" cy="4" r="2.2" fill="#ffffff" />
          <circle cx="7.4" cy="4" r="1.8" fill="#0099b5" />
        </svg>
      );
    case 'TR':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="24" fill="#e30a17" />
          <circle cx="14" cy="12" r="5.5" fill="#ffffff" />
          <circle cx="15.5" cy="12" r="4.4" fill="#e30a17" />
          <circle cx="21" cy="12" r="1.6" fill="#ffffff" />
        </svg>
      );
    case 'BR':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="24" fill="#009b3a" />
          <polygon points="18,3 32,12 18,21 4,12" fill="#fedf00" />
          <circle cx="18" cy="12" r="4.5" fill="#002776" />
        </svg>
      );
    case 'AR':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="8" fill="#74acdf" />
          <rect y="8" width="36" height="8" fill="#ffffff" />
          <rect y="16" width="36" height="8" fill="#74acdf" />
          <circle cx="18" cy="12" r="2.3" fill="#f6b40e" />
        </svg>
      );
    case 'ES':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="6" fill="#aa151b" />
          <rect y="6" width="36" height="12" fill="#f1bf00" />
          <rect y="18" width="36" height="6" fill="#aa151b" />
        </svg>
      );
    case 'EN':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="24" fill="#ffffff" />
          <rect x="15" width="6" height="24" fill="#ce1124" />
          <rect y="9" width="36" height="6" fill="#ce1124" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="12" height="24" fill="#0055a4" />
          <rect x="12" width="12" height="24" fill="#ffffff" />
          <rect x="24" width="12" height="24" fill="#ef4135" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="8" fill="#000000" />
          <rect y="8" width="36" height="8" fill="#dd0000" />
          <rect y="16" width="36" height="8" fill="#ffce00" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 24" className="w-8 h-5 rounded border border-white/25 shrink-0 shadow">
          <rect width="36" height="24" fill="#0284c7" />
        </svg>
      );
  }
}

export const FriendMatchModal: React.FC<FriendMatchModalProps> = ({
  userTeam,
  onStartOnlineMatch,
  onClose,
}) => {
  const [accountName, setAccountName] = useState(() => getMyAccountName(userTeam.name));
  const [myFlag, setMyFlag] = useState(() => getMyFlag());

  const [savedFriends, setSavedFriends] = useState<SavedFriend[]>(() => getSavedFriends());
  const [friendStatuses, setFriendStatuses] = useState<Record<string, { online: boolean; inFrendmatch: boolean }>>({});
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);

  // Blue button -> 3-digit code entry
  const [showCodeEntry, setShowCodeEntry] = useState(false);
  const [codeInput, setCodeInput] = useState('');

  // Big green button -> 3-digit 4-min code display
  const [myThreeCode, setMyThreeCode] = useState<string | null>(null);
  const [codeExpiresAt, setCodeExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  // Register live Frendmatch presence & check friend statuses
  useEffect(() => {
    let active = true;
    const syncPresence = async () => {
      try {
        await onlineMatchClient.registerPresence(userTeam, true);
        const list = getSavedFriends();
        if (list.length > 0) {
          await onlineMatchClient.checkFriends(list.map(f => f.accountId));
        }
      } catch {}
    };
    syncPresence();

    const interval = setInterval(() => {
      if (!active) return;
      const list = getSavedFriends();
      if (list.length > 0) {
        onlineMatchClient.checkFriends(list.map(f => f.accountId)).catch(() => {});
      }
    }, 5000);

    const unsub = onlineMatchClient.subscribe(msg => {
      if (!active) return;
      if (msg.type === 'code_3_created') {
        setMyThreeCode(msg.code);
        setCodeExpiresAt(msg.expiresAt);
        setLoading(false);
        setStatusMsg(`3 raqamli kodingiz 4 minutga berildi: ${msg.code}`);
      } else if (msg.type === 'code_3_found') {
        const f = msg.friend;
        const saved = addOrUpdateSavedFriend({
          accountId: f.accountId,
          accountName: f.accountName,
          flag: f.flag,
          team: f.team,
          addedAt: Date.now(),
        });
        setSavedFriends(saved);
        setFriendStatuses(prev => ({
          ...prev,
          [f.accountId]: { online: true, inFrendmatch: true },
        }));
        setSelectedFriendId(f.accountId);
        setCodeInput('');
        setShowCodeEntry(false);
        setLoading(false);
        setStatusMsg(`${f.accountName} do'stingiz saqlandi! Ulanish uchun ustiga bosing.`);
      } else if (msg.type === 'code_3_error') {
        setLoading(false);
        setStatusMsg(msg.message || 'Kod topilmadi.');
      } else if (msg.type === 'friends_status' && msg.statuses) {
        setFriendStatuses(prev => ({ ...prev, ...msg.statuses }));
      } else if (msg.type === 'presence_update') {
        setFriendStatuses(prev => ({
          ...prev,
          [msg.accountId]: { online: Boolean(msg.online), inFrendmatch: Boolean(msg.inFrendmatch) },
        }));
        if (msg.online && msg.accountName) {
          const existing = getSavedFriends().find(f => f.accountId === msg.accountId);
          if (existing) {
            const updated = addOrUpdateSavedFriend({
              ...existing,
              accountName: msg.accountName,
              flag: msg.flag || existing.flag,
              team: msg.team || existing.team,
            });
            setSavedFriends(updated);
          }
        }
      } else if (msg.type === 'friend_match_start') {
        onStartOnlineMatch(msg.role, msg.opponentTeam || userTeam);
      } else if (msg.type === 'error') {
        setLoading(false);
        setStatusMsg(msg.message || 'Xatolik yuz berdi');
      }
    });

    return () => {
      active = false;
      clearInterval(interval);
      unsub();
      // Mark not inside Frendmatch modal on close, while keeping socket alive if starting game
      onlineMatchClient.registerPresence(userTeam, false).catch(() => {});
    };
  }, [onStartOnlineMatch, userTeam]);

  // 4-minute countdown timer
  useEffect(() => {
    if (!codeExpiresAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((codeExpiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) {
        setMyThreeCode(null);
        setCodeExpiresAt(null);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [codeExpiresAt]);

  const handleSaveProfile = (nameVal: string, flagVal: string) => {
    setAccountName(nameVal);
    setMyFlag(flagVal);
    saveMyAccountName(nameVal);
    saveMyFlag(flagVal);
    onlineMatchClient.registerPresence(userTeam, true).catch(() => {});
  };

  const handleGenerateThreeDigitCode = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      await onlineMatchClient.createThreeDigitCode(userTeam);
    } catch {
      setLoading(false);
      setStatusMsg("Serverga ulanib bo'lmadi.");
    }
  };

  const handleLookupCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (codeInput.trim().length !== 3) {
      setStatusMsg("Iltimos, 3 ta raqamli kodni kiriting!");
      return;
    }
    setLoading(true);
    setStatusMsg(null);
    try {
      await onlineMatchClient.lookupThreeDigitCode(codeInput.trim());
    } catch {
      setLoading(false);
      setStatusMsg("Serverga ulanib bo'lmadi.");
    }
  };

  const handleConnectFriend = async (friend: SavedFriend) => {
    setLoading(true);
    setStatusMsg(`${friend.accountName} bilan ulanilmoqda...`);
    try {
      await onlineMatchClient.connectToFriend(friend.accountId, userTeam);
    } catch {
      setLoading(false);
      setStatusMsg("Ulanishda xatolik yuz berdi.");
    }
  };

  const handleCancelFriend = (accountId: string) => {
    const next = removeSavedFriend(accountId);
    setSavedFriends(next);
    if (selectedFriendId === accountId) setSelectedFriendId(null);
    setStatusMsg("Do'stlik (druziya) bekor qilindi va ro'yxatdan o'chirildi.");
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/80">
          <div className="flex items-center gap-2.5">
            <Wifi className="w-5 h-5 text-emerald-400" />
            <h2 className="font-athletic text-2xl font-black uppercase tracking-wider text-white">
              Frendmatch
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* My Account Name & Flag (Bayroq) */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-wrap items-center gap-2.5">
            <FlagSvg code={myFlag} />
            <input
              type="text"
              value={accountName}
              onChange={e => handleSaveProfile(e.target.value, myFlag)}
              placeholder="Akauntingiz nomi..."
              maxLength={22}
              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-sky-500"
            />
            <select
              value={myFlag}
              onChange={e => handleSaveProfile(accountName, e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 focus:outline-none"
            >
              {FLAG_OPTIONS.map(opt => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {statusMsg && (
            <div className="px-4 py-2.5 rounded-xl bg-sky-950/80 border border-sky-500/40 text-xs font-bold text-sky-200 text-center">
              {statusMsg}
            </div>
          )}

          {/* Saved Friends List (Persistent) */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
              <span>Saqlangan Do&apos;stlar ({savedFriends.length})</span>
              <span className="text-[11px]">Yashil = Onlayn · Qizil = Oflayn</span>
            </div>

            {savedFriends.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                Hali saqlangan do&apos;st yo&apos;q. Yuqoridagi ko&apos;k tugmani bosib 3 raqamli kodni kiriting!
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-56 overflow-y-auto pr-1">
                {savedFriends.map(friend => {
                  const st = friendStatuses[friend.accountId];
                  const isOnline = Boolean(st?.online);
                  const isSelected = selectedFriendId === friend.accountId;

                  return (
                    <div
                      key={friend.accountId}
                      className={`rounded-xl border transition-all overflow-hidden ${
                        isSelected
                          ? 'bg-slate-800/95 border-sky-400'
                          : 'bg-slate-950/85 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedFriendId(isSelected ? null : friend.accountId)}
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FlagSvg code={friend.flag} />
                          <div className="min-w-0">
                            <div className="font-athletic text-lg font-black text-white uppercase truncate">
                              {friend.accountName}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {friend.team?.name || 'Klub'}
                            </div>
                          </div>
                        </div>

                        {/* Right-side Green or Red dot */}
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-bold text-slate-300">
                            {isOnline ? (st?.inFrendmatch ? 'Frendmatch' : 'Onlayn') : 'Oflayn'}
                          </span>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border border-white/40 ${
                              isOnline
                                ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.9)]'
                                : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]'
                            }`}
                            title={isOnline ? 'Akauntida / Frendmatchda onlayn' : 'Oflayn'}
                          />
                        </div>
                      </button>

                      {/* Clicking a friend reveals "Ulanish" & "Bekor qilish" buttons */}
                      {isSelected && (
                        <div className="px-4 pb-3 pt-1 flex items-center gap-2.5 border-t border-white/10">
                          <button
                            onClick={() => handleConnectFriend(friend)}
                            disabled={loading}
                            className="flex-1 py-2 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Ulanish</span>
                          </button>

                          <button
                            onClick={() => handleCancelFriend(friend.accountId)}
                            className="flex-1 py-2 px-4 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 shadow"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Bekor qilish</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* TOP BUTTON: Blue Button (Ko'k tugma) -> Enter 3-digit code */}
          <div className="flex flex-col gap-2.5 pt-2 border-t border-slate-800">
            <button
              onClick={() => setShowCodeEntry(prev => !prev)}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-blue-600 hover:from-sky-500 hover:to-blue-500 text-white font-athletic text-lg font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              <UserPlus className="w-5 h-5" />
              <span>3 Raqamli Kod Yozish (Do&apos;st Qo&apos;shish)</span>
            </button>

            {showCodeEntry && (
              <form
                onSubmit={handleLookupCode}
                className="p-3.5 rounded-xl bg-slate-950 border border-sky-500/50 flex items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={codeInput}
                  onChange={e => setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  placeholder="3 ta raqam (masalan: 482)"
                  maxLength={3}
                  className="flex-1 px-3 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-center font-mono-numbers text-xl font-black tracking-widest text-white focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={loading || codeInput.length !== 3}
                  className="px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs uppercase flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Search className="w-4 h-4" />
                  <span>Topish</span>
                </button>
              </form>
            )}

            {/* Active 4-Minute 3-Digit Code Display */}
            {myThreeCode && (
              <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-400/60 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-300 block">
                    Sizning 3 raqamli kodingiz (4 minutga):
                  </span>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <span className="font-mono-numbers text-3xl font-black tracking-widest text-amber-300">
                      {myThreeCode}
                    </span>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(myThreeCode);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white"
                      title="Nusxalash"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-slate-950 border border-emerald-500/40 font-mono-numbers text-sm font-black text-emerald-300">
                  {formatTimer(secondsLeft)}
                </div>
              </div>
            )}

            {/* BOTTOM BIG GREEN BUTTON: Generate 3-digit code valid for 4 minutes */}
            <button
              onClick={handleGenerateThreeDigitCode}
              disabled={loading}
              className="w-full py-4 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-slate-950 font-athletic text-2xl font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(16,185,129,0.35)] active:scale-99 transition-all"
            >
              <Wifi className="w-6 h-6" />
              <span>3 Raqamli Kod Olish (4 Minut)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
